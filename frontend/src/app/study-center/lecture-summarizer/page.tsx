'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSearchParams } from 'next/navigation';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getAvailableCourses, getCurrentUserId } from '../../../services/api';
import { lectureNotesService } from '../../../services/lectureNotesService';
import { uploadChunkToStorage, deleteJobChunks } from '../../../utils/firebaseStorageUpload';
import { FeatureLock } from '../../../components/FeatureLock';
import { useCustomAnalytics } from '@/hooks/useCustomAnalytics';

// Type definitions
interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
}

interface TranscriptResult {
  transcript: string;
  duration?: number;
  language?: string;
  courseId: string;
  courseName: string;
  lectureTitle: string;
  jobId?: string;
}

interface GeneratedNotes {
  title?: string;
  tldr?: string;
  summary?: string;
  keyPoints?: string[];
  detailedNotes?: string;
  studyQuestions?: string[];
  topics?: string[];
  timestamp: string;
  generatedBy?: string;
  wordCount?: number;
  duration?: number;
  transcript?: string;
  metadata?: {
    lectureTitle?: string;
    duration?: number;
    wordCount?: number;
    language?: string;
    confidence?: number;
  };
  jobId?: string;
  contentAnalysis?: {
    subjectArea: string;
    contentType: string;
    complexityLevel?: string;
    mainThesis?: string;
    selectedSections: string[];
  };
  definitions?: Array<{
    term: string;
    definition: string;
  }>;
  insights?: Array<{
    insight: string;
    significance: string;
  }>;
  connections?: Array<{
    concepts: string[];
    relationship: string;
  }>;
  quickReview?: string[];
  stepByStep?: Array<{
    title: string;
    steps: string[];
  }>;
  examples?: Array<{
    title: string;
    description: string;
    significance: string;
  }>;
  formulas?: Array<{
    name: string;
    formula: string;
    explanation: string;
  }>;
  timeline?: Array<{
    date: string;
    event: string;
    significance: string;
  }>;
  causeEffect?: Array<{
    cause: string;
    effect: string;
    explanation: string;
  }>;
  comparisons?: Array<{
    item1: string;
    item2: string;
    similarities: string[];
    differences: string[];
  }>;
}

import {
  Clock,
  Copy,
  FileText,
  BookOpen,
  CheckCircle,
  AlertCircle,
  Loader2,
  Mic,
  Sparkles,
  Lightbulb,
  Calculator,
  Calendar,
  ArrowRight,
  GitCompare,
  Zap,
  Target,
  Link2,
  ListChecks,
  Plus,
  HardDrive,
  Check,
  Save,
  X
} from 'lucide-react';

/**
 * Helper function to render text with markdown-style formatting
 * Handles: **bold**, *italic*, _italic_, and nested combinations
 */
function formatMarkdownText(text: string): React.ReactNode {
  if (!text) return text;

  const processText = (input: string, keyPrefix: string = ''): React.ReactNode[] => {
    const result: React.ReactNode[] = [];
    let remaining = input;
    let keyIndex = 0;

    while (remaining.length > 0) {
      const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
      if (boldMatch) {
        const boldContent = boldMatch[1];
        const innerContent = processText(boldContent, `${keyPrefix}b${keyIndex}-`);
        result.push(
          <strong key={`${keyPrefix}bold-${keyIndex}`} className="font-semibold text-[var(--text-primary)]">
            {innerContent}
          </strong>
        );
        remaining = remaining.slice(boldMatch[0].length);
        keyIndex++;
        continue;
      }

      const italicAsteriskMatch = remaining.match(/^\*([^*\n]+)\*/);
      if (italicAsteriskMatch) {
        result.push(
          <em key={`${keyPrefix}italic-${keyIndex}`} className="italic">
            {italicAsteriskMatch[1]}
          </em>
        );
        remaining = remaining.slice(italicAsteriskMatch[0].length);
        keyIndex++;
        continue;
      }

      const italicUnderscoreMatch = remaining.match(/^_([^_\n]+)_/);
      if (italicUnderscoreMatch) {
        result.push(
          <em key={`${keyPrefix}italic-u-${keyIndex}`} className="italic">
            {italicUnderscoreMatch[1]}
          </em>
        );
        remaining = remaining.slice(italicUnderscoreMatch[0].length);
        keyIndex++;
        continue;
      }

      const nextSpecial = remaining.search(/[*_]/);
      if (nextSpecial === -1) {
        result.push(remaining);
        break;
      } else if (nextSpecial === 0) {
        result.push(remaining[0]);
        remaining = remaining.slice(1);
      } else {
        result.push(remaining.slice(0, nextSpecial));
        remaining = remaining.slice(nextSpecial);
      }
      keyIndex++;
    }

    return result;
  };

  return processText(text);
}

// Chunk interval: 5 minutes in milliseconds
const CHUNK_INTERVAL_MS = 5 * 60 * 1000;
const CHUNK_DURATION_SECONDS = 300;

export default function LectureNotesPage() {
  const { user, loading: authLoading } = useAuth();
  const { trackAITool, trackError } = useCustomAnalytics();
  const searchParams = useSearchParams();
  const courseIdFromUrl = searchParams.get('courseId');

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [lectureTitle, setLectureTitle] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedNotes, setGeneratedNotes] = useState<GeneratedNotes | null>(null);
  const [error, setError] = useState('');

  // Live recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [chunkSendingStatus, setChunkSendingStatus] = useState<Record<number, 'sending' | 'success' | 'error'>>({});

  // Transcript state
  const [transcriptResult, setTranscriptResult] = useState<TranscriptResult | null>(null);

  // Save status state
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);
  const [savedToDrive, setSavedToDrive] = useState(false);

  // Refs for values accessed from interval/event callbacks
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const chunkTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const chunkIndexRef = useRef<number>(0);
  const jobIdRef = useRef<string>('');
  const mimeTypeRef = useRef<string>('audio/webm;codecs=opus');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const selectedCourseRef = useRef<string>('');
  const lectureTitleRef = useRef<string>('');

  // Keep refs in sync with state for callback access
  useEffect(() => { selectedCourseRef.current = selectedCourse; }, [selectedCourse]);
  useEffect(() => { lectureTitleRef.current = lectureTitle; }, [lectureTitle]);

  // Load courses once auth is ready
  useEffect(() => {
    if (!authLoading && user) {
      loadCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, courseIdFromUrl]);

  const loadCourses = async () => {
    try {
      const response = await getAvailableCourses() as { success?: boolean; courses?: Course[] };
      if (response?.success && response?.courses) {
        const currentSemesterCourses = response.courses;
        setCourses(currentSemesterCourses);

        if (courseIdFromUrl && currentSemesterCourses.length > 0) {
          const courseExists = currentSemesterCourses.find(course => course.id.toString() === courseIdFromUrl);
          if (courseExists) {
            setSelectedCourse(courseIdFromUrl);
          }
        }
      }
    } catch (error) {
      console.error('Error loading courses:', error);
    }
  };

  // Format recording time for display
  const formatRecordingTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  /**
   * Create a new MediaRecorder segment on the existing stream.
   * The stream stays alive; only the recorder is cycled.
   */
  const startNewRecorderSegment = useCallback(() => {
    const stream = currentStreamRef.current;
    if (!stream) return;

    const mimeType = mimeTypeRef.current;
    const recorder = new MediaRecorder(stream, { mimeType });

    audioChunksRef.current = [];

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    recorder.onerror = (event: Event) => {
      const errorEvent = event as MediaRecorderErrorEvent;
      console.error('Recording error:', errorEvent.error);
      setError('Recording failed: ' + errorEvent.error?.message);
    };

    recorder.start(1000); // 1-second timeslice
    setMediaRecorder(recorder);
    mediaRecorderRef.current = recorder;

    console.log(`[Recording] New recorder segment started (chunk ${chunkIndexRef.current})`);
  }, []);

  /**
   * Upload an audio blob to Firebase Storage and send it to the backend for transcription.
   */
  const sendChunkToBackend = useCallback(async (blob: Blob, idx: number, isLast: boolean) => {
    const jobId = jobIdRef.current;
    const mimeType = mimeTypeRef.current;

    console.log(`[Recording] Sending chunk ${idx} (${(blob.size / 1024 / 1024).toFixed(1)}MB, isLast=${isLast})`);

    setChunkSendingStatus(prev => ({ ...prev, [idx]: 'sending' }));

    try {
      const userId = getCurrentUserId();
      if (!userId) throw new Error('User not authenticated');

      // Upload blob to Firebase Storage
      const downloadUrl = await uploadChunkToStorage(blob, userId, jobId, idx, mimeType);

      // Get course info from refs
      const courseId = selectedCourseRef.current;
      const title = lectureTitleRef.current;

      // Find course name (use string comparison since select values are strings)
      const courseData = courses.find(c => String(c.id) === String(courseId));
      const courseName = courseData ? courseData.name : 'Unknown Course';

      // Estimate duration: 5 min for full chunks, proportional for last chunk
      const estimatedDuration = isLast
        ? (blob.size > 0 ? CHUNK_DURATION_SECONDS : 0) // Groq will return actual duration
        : CHUNK_DURATION_SECONDS;

      // Send to backend for transcription
      await lectureNotesService.sendChunkForTranscription(
        jobId,
        downloadUrl,
        idx,
        estimatedDuration,
        isLast,
        courseId,
        courseName,
        title
      );

      setChunkSendingStatus(prev => ({ ...prev, [idx]: 'success' }));
      console.log(`[Recording] Chunk ${idx} transcribed successfully`);
    } catch (err) {
      console.error(`[Recording] Chunk ${idx} failed:`, err);
      setChunkSendingStatus(prev => ({ ...prev, [idx]: 'error' }));
      throw err; // Re-throw so callers know it failed
    }
  }, [courses]);

  /**
   * Handle the 5-minute chunk boundary.
   * Stops the current recorder, captures the blob, starts a new recorder, and sends the chunk.
   */
  const handleChunkBoundary = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;

    const currentIdx = chunkIndexRef.current;
    console.log(`[Recording] Chunk boundary reached (chunk ${currentIdx})`);

    // Stop current recorder and wait for it to finish
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const mimeType = mimeTypeRef.current;
        const capturedBlob = new Blob(audioChunksRef.current, { type: mimeType });
        resolve(capturedBlob);
      };
      recorder.stop();
    });

    // Immediately start a new recorder segment (minimizes audio gap)
    chunkIndexRef.current = currentIdx + 1;
    startNewRecorderSegment();

    // Send the captured chunk in the background (fire-and-forget)
    sendChunkToBackend(blob, currentIdx, false).catch(err => {
      console.error(`[Recording] Background chunk ${currentIdx} send failed:`, err);
    });
  }, [startNewRecorderSegment, sendChunkToBackend]);

  /**
   * Start a new live recording session with chunked background transcription.
   */
  const startRecording = async () => {
    try {
      setError('');
      console.log('Starting live recording with chunked transcription...');

      // Generate job ID
      const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      jobIdRef.current = jobId;
      chunkIndexRef.current = 0;

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        }
      });

      currentStreamRef.current = stream;

      // Detect best mime type
      let mimeType = 'audio/webm;codecs=opus';
      if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      }
      mimeTypeRef.current = mimeType;

      // Start first recorder segment
      startNewRecorderSegment();

      // Set recording state
      setIsRecording(true);
      setRecordingTime(0);
      setChunkSendingStatus({});

      // Start the 1-second display timer
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Start the 5-minute chunk boundary timer
      chunkTimerRef.current = setInterval(() => {
        handleChunkBoundary();
      }, CHUNK_INTERVAL_MS);

      console.log(`[Recording] Started successfully (jobId: ${jobId}, mimeType: ${mimeType})`);

    } catch (error) {
      console.error('Failed to start recording:', error);
      setError('Failed to access microphone: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  /**
   * Stop recording, send final chunk, wait for transcript combination, then show transcript.
   */
  const stopRecording = async () => {
    console.log('Stopping recording...');

    // Clear timers first
    if (chunkTimerRef.current) {
      clearInterval(chunkTimerRef.current);
      chunkTimerRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    const jobId = jobIdRef.current;
    const finalIdx = chunkIndexRef.current;

    setIsRecording(false);
    setIsFinalizing(true);

    try {
      // Stop recorder and capture final blob
      let finalBlob: Blob;
      if (recorder && recorder.state === 'recording') {
        finalBlob = await new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            const mimeType = mimeTypeRef.current;
            const capturedBlob = new Blob(audioChunksRef.current, { type: mimeType });
            resolve(capturedBlob);
          };
          recorder.stop();
        });
      } else {
        // Recorder already stopped (edge case)
        const mimeType = mimeTypeRef.current;
        finalBlob = new Blob(audioChunksRef.current, { type: mimeType });
      }

      // Release microphone
      if (currentStreamRef.current) {
        currentStreamRef.current.getTracks().forEach(track => track.stop());
        currentStreamRef.current = null;
      }

      setMediaRecorder(null);
      mediaRecorderRef.current = null;

      // Send final chunk (this triggers backend transcription + combination + token deduction)
      // The backend completes all processing before returning, so no polling needed.
      if (finalBlob.size > 0) {
        await sendChunkToBackend(finalBlob, finalIdx, true);
      }

      // Fetch the combined transcript directly (backend already combined before responding)
      console.log(`[Recording] Fetching combined transcript (jobId: ${jobId})...`);
      const transcriptData = await lectureNotesService.getCombinedTranscript(jobId);

      const courseId = selectedCourseRef.current;
      const courseData = courses.find(c => String(c.id) === String(courseId));
      const courseName = courseData ? courseData.name : 'Unknown Course';

      // Show transcript modal
      setTranscriptResult({
        transcript: transcriptData.transcript,
        duration: transcriptData.duration,
        language: transcriptData.language,
        courseId: courseId,
        courseName: courseName,
        lectureTitle: lectureTitleRef.current || `Lecture ${new Date().toLocaleDateString()}`,
        jobId: jobId
      });

    } catch (err) {
      console.error('[Recording] Error during finalization:', err);
      setError(err instanceof Error ? err.message : 'Failed to process recording');
    } finally {
      setIsFinalizing(false);
    }
  };

  const cancelRecording = () => {
    console.log('Cancelling recording...');

    // Clear timers
    if (chunkTimerRef.current) {
      clearInterval(chunkTimerRef.current);
      chunkTimerRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    // Stop recorder
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      recorder.onstop = () => {}; // Prevent any processing
      recorder.stop();
    }

    // Release microphone
    if (currentStreamRef.current) {
      currentStreamRef.current.getTracks().forEach(track => track.stop());
      currentStreamRef.current = null;
    }

    // Clean up Firebase Storage chunks if any were sent
    const jobId = jobIdRef.current;
    const chunkCount = chunkIndexRef.current;
    if (jobId && chunkCount > 0) {
      const userId = getCurrentUserId();
      if (userId) {
        deleteJobChunks(userId, jobId, chunkCount, mimeTypeRef.current).catch(err => {
          console.warn('[Recording] Cleanup failed:', err);
        });
      }
      // Also delete the job from backend
      lectureNotesService.cleanupCancelledJob(jobId).catch(err => {
        console.warn('[Recording] Job cleanup failed:', err);
      });
    }

    // Reset state
    setIsRecording(false);
    setRecordingTime(0);
    setMediaRecorder(null);
    mediaRecorderRef.current = null;
    setChunkSendingStatus({});
    audioChunksRef.current = [];
    chunkIndexRef.current = 0;
    jobIdRef.current = '';

    console.log('Recording cancelled');
  };

  // Helper to map API notes response to the display format
  const mapNotesToDisplay = (aiNotes: Record<string, unknown>, title: string, transcript?: string, duration?: number, language?: string, jobId?: string): GeneratedNotes => {
    return {
      title: (aiNotes.title as string) || title,
      tldr: aiNotes.tldr as string,
      summary: (aiNotes.summary as string) || 'AI-generated summary not available',
      keyPoints: (aiNotes.keyPoints as string[]) || [],
      detailedNotes: (aiNotes.detailedNotes as string) || 'AI-generated detailed notes not available',
      studyQuestions: (aiNotes.studyQuestions as string[]) || [],
      topics: (aiNotes.topics as string[]) || [],
      definitions: (aiNotes.definitions as GeneratedNotes['definitions']) || [],
      insights: (aiNotes.insights as GeneratedNotes['insights']) || [],
      connections: (aiNotes.connections as GeneratedNotes['connections']) || [],
      quickReview: (aiNotes.quickReview as string[]) || [],
      examples: (aiNotes.examples as GeneratedNotes['examples']) || [],
      formulas: (aiNotes.formulas as GeneratedNotes['formulas']) || [],
      timeline: (aiNotes.timeline as GeneratedNotes['timeline']) || [],
      causeEffect: (aiNotes.causeEffect as GeneratedNotes['causeEffect']) || [],
      comparisons: (aiNotes.comparisons as GeneratedNotes['comparisons']) || [],
      stepByStep: (aiNotes.stepByStep as GeneratedNotes['stepByStep']) || [],
      contentAnalysis: aiNotes.contentAnalysis as GeneratedNotes['contentAnalysis'],
      jobId: jobId,
      transcript: transcript,
      metadata: {
        lectureTitle: title,
        duration: duration,
        wordCount: transcript ? transcript.split(/\s+/).length : undefined,
        language: language,
      },
      timestamp: new Date().toISOString(),
      generatedBy: (aiNotes.generatedBy as string) || 'Gemini AI',
      wordCount: transcript ? transcript.split(/\s+/).length : undefined,
      duration: duration,
    };
  };

  // Resume pending note generation on page load
  useEffect(() => {
    if (authLoading || !user) return;

    const pending = localStorage.getItem('pendingLectureJob');
    if (!pending) return;

    let parsed: { jobId: string; title: string };
    try {
      parsed = JSON.parse(pending);
    } catch {
      localStorage.removeItem('pendingLectureJob');
      return;
    }

    // Show skeleton immediately
    setIsProcessing(true);

    const pollForNotes = async () => {
      const maxAttempts = 60; // ~5 minutes at 5s intervals
      for (let i = 0; i < maxAttempts; i++) {
        try {
          const result = await lectureNotesService.getJobStatus(parsed.jobId);
          const status = result.status || result;

          if (status.isComplete && status.generatedNotes) {
            const notes = mapNotesToDisplay(
              status.generatedNotes,
              parsed.title,
              status.transcription?.text,
              status.transcription?.duration,
              status.transcription?.language,
              parsed.jobId
            );
            setGeneratedNotes(notes);
            setIsProcessing(false);
            localStorage.removeItem('pendingLectureJob');
            return;
          }

          if (status.hasError) {
            setError('Note generation failed. Please try again.');
            setIsProcessing(false);
            localStorage.removeItem('pendingLectureJob');
            return;
          }
        } catch (err) {
          console.error('Error polling for pending notes:', err);
        }

        await new Promise(resolve => setTimeout(resolve, 5000));
      }

      // Timed out
      setError('Note generation is taking longer than expected. Please try again.');
      setIsProcessing(false);
      localStorage.removeItem('pendingLectureJob');
    };

    pollForNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const handleGenerateNotes = async () => {
    if (!transcriptResult) return;

    setIsProcessing(true);

    // Save to localStorage so user can close the tab and come back
    if (transcriptResult.jobId) {
      localStorage.setItem('pendingLectureJob', JSON.stringify({
        jobId: transcriptResult.jobId,
        title: transcriptResult.lectureTitle,
      }));
    }

    try {
      const { getIdToken } = await import('firebase/auth');
      const { auth } = await import('../../../config/firebase');

      if (!auth.currentUser) {
        throw new Error('User not authenticated. Please log in to generate AI notes.');
      }

      const token = await getIdToken(auth.currentUser);

      const response = await fetch(`${process.env.NEXT_PUBLIC_AI_TOOLS_API_URL}/lecture-notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          transcript: transcriptResult.transcript,
          title: transcriptResult.lectureTitle,
          jobId: transcriptResult.jobId,
          options: {
            includeKeyPoints: true,
            includeSummary: true,
            includeDetailedNotes: true,
            includeQuestions: true,
            maxKeyPoints: 12,
            summaryLength: 'comprehensive'
          }
        })
      });

      if (!response.ok) {
        let errorMessage = `API error: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch (e) {
          console.error('Failed to parse error response:', e);
        }

        if (response.status === 401) {
          errorMessage = 'Authentication failed. Please refresh the page and try again.';
        }

        throw new Error(errorMessage);
      }

      const aiNotes = await response.json();

      if (aiNotes.generating) {
        console.log('Notes still generating in background, polling...');
        await new Promise(resolve => setTimeout(resolve, 3000));
        return handleGenerateNotes();
      }

      const formattedNotes = mapNotesToDisplay(
        aiNotes,
        transcriptResult.lectureTitle,
        transcriptResult.transcript,
        transcriptResult.duration,
        transcriptResult.language,
        transcriptResult.jobId
      );

      setGeneratedNotes(formattedNotes);
      setIsProcessing(false);
      localStorage.removeItem('pendingLectureJob');

      trackAITool('lecture_notes', true, null, {
        action: 'generate_notes',
        transcriptLength: transcriptResult.transcript?.length || 0,
        hasJobId: !!transcriptResult.jobId
      });

    } catch (error) {
      console.error('Error generating AI notes:', error);
      setError('Failed to generate AI lecture notes: ' + (error instanceof Error ? error.message : 'Unknown error'));
      setIsProcessing(false);
      localStorage.removeItem('pendingLectureJob');

      trackError('api_failure', '/api/lecture-notes/generate', error instanceof Error ? error.message : 'Unknown error', {
        action: 'generate_notes'
      });
    }
  };

  const handleSaveToGoogleDrive = async () => {
    if (!generatedNotes) {
      alert('No lecture notes to save. Please generate notes first.');
      return;
    }

    if (!selectedCourse) {
      alert('Please select a course before saving to Google Drive.');
      return;
    }

    setIsSavingToDrive(true);
    try {
      const selectedCourseData = courses.find(c => c.id === parseInt(selectedCourse));
      const courseName = selectedCourseData ? selectedCourseData.name : 'Unknown Course';

      if (generatedNotes.jobId) {
        await lectureNotesService.saveToGoogleDrive(
          generatedNotes.jobId,
          selectedCourse,
          courseName
        );
      } else {
        await lectureNotesService.saveDirectNotesToGoogleDrive(
          generatedNotes,
          selectedCourse,
          courseName
        );
      }

      setSavedToDrive(true);
      setTimeout(() => setSavedToDrive(false), 3000);
    } catch (error) {
      console.error('Error saving to Google Drive:', error);

      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage?.includes('authentication') || errorMessage?.includes('Google Drive authentication required')) {
        alert('Google Drive authentication required. Please connect your Google account in Settings.');
      } else if (errorMessage?.includes('403') || errorMessage?.includes('access denied')) {
        alert('Google Drive access denied. Please check your permissions.');
      } else if (errorMessage?.includes('404') || errorMessage?.includes('not found')) {
        alert('Lecture notes not found. Please try generating notes again.');
      } else {
        alert(`Failed to save to Google Drive: ${errorMessage || 'Unknown error'}`);
      }
    } finally {
      setIsSavingToDrive(false);
    }
  };

  const handleStartNew = () => {
    if (isRecording) {
      cancelRecording();
    }

    setSelectedCourse('');
    setLectureTitle('');
    setIsProcessing(false);
    setGeneratedNotes(null);
    setError('');
    localStorage.removeItem('pendingLectureJob');
    setIsRecording(false);
    setRecordingTime(0);
    setMediaRecorder(null);
    mediaRecorderRef.current = null;
    setIsFinalizing(false);
    setChunkSendingStatus({});
    setTranscriptResult(null);
    audioChunksRef.current = [];
    chunkIndexRef.current = 0;
    jobIdRef.current = '';
    currentStreamRef.current = null;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      if (chunkTimerRef.current) {
        clearInterval(chunkTimerRef.current);
      }
      if (currentStreamRef.current) {
        currentStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <FeatureLock feature="lectureNotetaker">
      <div className="min-h-screen bg-[var(--light-grey)]" suppressHydrationWarning>
        <Header title="Lecture Notetaker" />
        <Breadcrumb />
        <div className="p-4 sm:p-8">
          <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="mb-6 sm:mb-8">
            <div className="flex items-start sm:items-center mb-4">
              <div className="p-2 sm:p-3 bg-blue-100 dark:bg-blue-900/20 rounded-xl mr-3 sm:mr-4 flex-shrink-0">
                <Mic className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-xl sm:text-3xl font-bold text-[var(--text-primary)]">Lecture Notetaker</h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Record live lectures to get AI-generated notes with summaries
                </p>
              </div>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              Costs 1 token per 6 minutes of audio.
            </p>
          </div>

          {/* Main Content */}
          {generatedNotes ? (
            /* Generated Notes Display */
            <div className="space-y-6">
              {/* Notes Header */}
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-xl mr-4">
                      <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                        {generatedNotes?.title || 'Lecture Notes Generated'}
                      </h2>
                      <p className="text-[var(--text-secondary)]">
                        {generatedNotes?.contentAnalysis?.subjectArea && (
                          <span className="mr-2">{generatedNotes.contentAnalysis.subjectArea}</span>
                        )}
                        {generatedNotes?.contentAnalysis?.complexityLevel && (
                          <span className="text-sm bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded">
                            {generatedNotes.contentAnalysis.complexityLevel}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleSaveToGoogleDrive}
                      disabled={isSavingToDrive}
                      className={`p-2 rounded-lg transition-colors ${
                        savedToDrive
                          ? 'bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                          : 'bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/30'
                      }`}
                      title="Save to Google Drive"
                    >
                      {isSavingToDrive ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : savedToDrive ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <HardDrive className="h-5 w-5" />
                      )}
                    </button>

                    <button
                      onClick={handleStartNew}
                      className="p-2 bg-[var(--muted)] text-[var(--text-secondary)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                      title="Take new lecture notes"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>

              </div>

              {/* Generated Notes Content */}
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)]">
                <div className="p-6 border-b border-[var(--border)]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center">
                      <FileText className="h-5 w-5 mr-2 text-blue-600" />
                      Adaptive Lecture Notes
                    </h3>
                    {generatedNotes?.contentAnalysis && (
                      <div className="text-sm text-[var(--text-secondary)]">
                        {generatedNotes.contentAnalysis.subjectArea} • {generatedNotes.contentAnalysis.contentType}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-6 space-y-8">
                  {/* TL;DR */}
                  {generatedNotes?.tldr && (
                    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border border-amber-200 dark:border-[var(--border)] rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-amber-900 dark:text-[var(--text-primary)] mb-3 flex items-center">
                        <Zap className="h-5 w-5 mr-2 text-amber-600 dark:text-amber-300" />
                        TL;DR - Essential Takeaway
                      </h4>
                      <p className="text-[var(--text-primary)] leading-relaxed text-lg">
                        {formatMarkdownText(generatedNotes.tldr)}
                      </p>
                    </div>
                  )}

                  {/* Main Thesis */}
                  {generatedNotes?.contentAnalysis?.mainThesis && (
                    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border border-indigo-200 dark:border-[var(--border)] rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-indigo-900 dark:text-[var(--text-primary)] mb-3 flex items-center">
                        <Target className="h-5 w-5 mr-2 text-indigo-600 dark:text-indigo-300" />
                        Central Thesis
                      </h4>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        {formatMarkdownText(generatedNotes.contentAnalysis.mainThesis)}
                      </p>
                    </div>
                  )}

                  {/* Quick Review */}
                  {generatedNotes?.quickReview && generatedNotes.quickReview.length > 0 && (
                    <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border border-emerald-200 dark:border-[var(--border)] rounded-xl p-6">
                      <h4 className="text-lg font-semibold text-emerald-900 dark:text-[var(--text-primary)] mb-4 flex items-center">
                        <ListChecks className="h-5 w-5 mr-2 text-emerald-600 dark:text-emerald-300" />
                        Quick Review - Must Know for Exams
                      </h4>
                      <ul className="space-y-2">
                        {generatedNotes.quickReview.map((item, index) => (
                          <li key={index} className="flex items-start">
                            <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-300 mr-2 flex-shrink-0 mt-0.5" />
                            <span className="text-[var(--text-primary)]">{formatMarkdownText(item)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Summary */}
                  {generatedNotes?.summary && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <BookOpen className="h-5 w-5 mr-2 text-blue-600" />
                        Summary
                      </h4>
                      <div className="prose max-w-none">
                        <div className="whitespace-pre-wrap text-[var(--text-primary)] leading-relaxed bg-blue-50 p-4 rounded-lg">
                          {formatMarkdownText(generatedNotes.summary)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Key Points */}
                  {generatedNotes?.keyPoints && generatedNotes.keyPoints.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Sparkles className="h-5 w-5 mr-2 text-green-600" />
                        Key Points
                      </h4>
                      <ul className="space-y-3">
                        {generatedNotes.keyPoints.map((point, index) => (
                          <li key={index} className="flex items-start bg-green-50 p-3 rounded-lg">
                            <div className="w-6 h-6 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-semibold mr-3 flex-shrink-0 mt-0.5">
                              {index + 1}
                            </div>
                            <span className="text-[var(--text-primary)] leading-relaxed">{formatMarkdownText(point)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Key Insights */}
                  {generatedNotes?.insights && generatedNotes.insights.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Lightbulb className="h-5 w-5 mr-2 text-amber-500" />
                        Key Insights
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.insights.map((item, index) => (
                          <div key={index} className="bg-amber-50 p-4 rounded-lg border-l-4 border-amber-500">
                            <p className="text-[var(--text-primary)] font-medium mb-2">{formatMarkdownText(item.insight)}</p>
                            <p className="text-[var(--text-secondary)] text-sm">
                              <span className="font-medium text-amber-700">Why it matters:</span> {formatMarkdownText(item.significance)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Concept Connections */}
                  {generatedNotes?.connections && generatedNotes.connections.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Link2 className="h-5 w-5 mr-2 text-cyan-600" />
                        Concept Connections
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.connections.map((conn, index) => (
                          <div key={index} className="bg-cyan-50 p-4 rounded-lg border border-cyan-200">
                            <div className="flex items-center flex-wrap gap-2 mb-3">
                              {conn.concepts.map((concept, cIndex) => (
                                <span key={cIndex} className="flex items-center">
                                  <span className="bg-cyan-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                                    {formatMarkdownText(concept)}
                                  </span>
                                  {cIndex < conn.concepts.length - 1 && (
                                    <ArrowRight className="h-4 w-4 text-cyan-400 mx-1" />
                                  )}
                                </span>
                              ))}
                            </div>
                            <p className="text-[var(--text-primary)]">{formatMarkdownText(conn.relationship)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Definitions */}
                  {generatedNotes?.definitions && generatedNotes.definitions.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <BookOpen className="h-5 w-5 mr-2 text-purple-600" />
                        Essential Vocabulary
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.definitions.map((def, index) => (
                          <div key={index} className="bg-purple-50 p-4 rounded-lg border-l-4 border-purple-600">
                            <h5 className="font-semibold text-purple-900 dark:text-[var(--text-primary)] mb-2">{formatMarkdownText(def.term)}</h5>
                            <p className="text-[var(--text-primary)]">{formatMarkdownText(def.definition)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step-by-Step Processes */}
                  {generatedNotes?.stepByStep && generatedNotes.stepByStep.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <CheckCircle className="h-5 w-5 mr-2 text-indigo-600 dark:text-indigo-300" />
                        Processes & Procedures
                      </h4>
                      <div className="space-y-6">
                        {generatedNotes.stepByStep.map((process, index) => (
                          <div key={index} className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-lg">
                            <h5 className="font-semibold text-indigo-900 dark:text-[var(--text-primary)] mb-3">{formatMarkdownText(process.title)}</h5>
                            <ol className="space-y-2">
                              {process.steps.map((step, stepIndex) => (
                                <li key={stepIndex} className="flex items-start">
                                  <div className="w-6 h-6 bg-indigo-600 text-white rounded-full flex items-center justify-center text-sm font-semibold mr-3 flex-shrink-0">
                                    {stepIndex + 1}
                                  </div>
                                  <span className="text-[var(--text-primary)]">{formatMarkdownText(step)}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Examples */}
                  {generatedNotes?.examples && generatedNotes.examples.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Lightbulb className="h-5 w-5 mr-2 text-yellow-600" />
                        Examples & Case Studies
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.examples.map((example, index) => (
                          <div key={index} className="bg-yellow-50 p-4 rounded-lg border-l-4 border-yellow-600">
                            <h5 className="font-semibold text-yellow-900 dark:text-[var(--text-primary)] mb-2">{formatMarkdownText(example.title)}</h5>
                            <p className="text-[var(--text-primary)] mb-2">{formatMarkdownText(example.description)}</p>
                            <p className="text-sm text-yellow-800 font-medium">
                              <strong>Significance:</strong> {formatMarkdownText(example.significance)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Formulas */}
                  {generatedNotes?.formulas && generatedNotes.formulas.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Calculator className="h-5 w-5 mr-2 text-blue-600" />
                        Formulas & Equations
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.formulas.map((formula, index) => (
                          <div key={index} className="bg-blue-50 p-4 rounded-lg border-l-4 border-blue-600">
                            <h5 className="font-semibold text-blue-900 dark:text-[var(--text-primary)] mb-2">{formatMarkdownText(formula.name)}</h5>
                            <div className="bg-[var(--card)] p-3 rounded border font-mono text-lg mb-2">
                              {formula.formula}
                            </div>
                            <p className="text-[var(--text-primary)]">{formatMarkdownText(formula.explanation)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Timeline */}
                  {generatedNotes?.timeline && generatedNotes.timeline.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <Calendar className="h-5 w-5 mr-2 text-green-600" />
                        Timeline
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.timeline.map((event, index) => (
                          <div key={index} className="flex items-start bg-green-50 p-4 rounded-lg">
                            <div className="w-20 flex-shrink-0 text-center">
                              <div className="bg-green-600 text-white px-2 py-1 rounded text-sm font-semibold">
                                {event.date}
                              </div>
                            </div>
                            <div className="ml-4 flex-1">
                              <h5 className="font-semibold text-green-900 mb-1">{formatMarkdownText(event.event)}</h5>
                              <p className="text-[var(--text-primary)]">{formatMarkdownText(event.significance)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cause and Effect */}
                  {generatedNotes?.causeEffect && generatedNotes.causeEffect.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <ArrowRight className="h-5 w-5 mr-2 text-orange-600 dark:text-orange-300" />
                        Cause & Effect
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.causeEffect.map((relationship, index) => (
                          <div key={index} className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border-l-4 border-orange-600">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                              <div>
                                <h5 className="font-semibold text-orange-900 dark:text-[var(--text-primary)] mb-1">Cause</h5>
                                <p className="text-[var(--text-primary)]">{formatMarkdownText(relationship.cause)}</p>
                              </div>
                              <div className="text-center">
                                <ArrowRight className="h-6 w-6 text-orange-600 dark:text-orange-300 mx-auto" />
                              </div>
                              <div>
                                <h5 className="font-semibold text-orange-900 dark:text-[var(--text-primary)] mb-1">Effect</h5>
                                <p className="text-[var(--text-primary)]">{formatMarkdownText(relationship.effect)}</p>
                              </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-orange-200 dark:border-orange-800/40">
                              <p className="text-sm text-orange-800 dark:text-orange-300">{formatMarkdownText(relationship.explanation)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Comparisons */}
                  {generatedNotes?.comparisons && generatedNotes.comparisons.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <GitCompare className="h-5 w-5 mr-2 text-teal-600" />
                        Comparisons
                      </h4>
                      <div className="space-y-4">
                        {generatedNotes.comparisons.map((comparison, index) => (
                          <div key={index} className="bg-teal-50 p-4 rounded-lg border-l-4 border-teal-600">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div>
                                <h5 className="font-semibold text-teal-900 mb-2">{formatMarkdownText(comparison.item1)}</h5>
                              </div>
                              <div>
                                <h5 className="font-semibold text-teal-900 mb-2">{formatMarkdownText(comparison.item2)}</h5>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                              <div>
                                <h6 className="font-medium text-green-800 mb-2">Similarities</h6>
                                <ul className="space-y-1">
                                  {comparison.similarities.map((similarity, simIndex) => (
                                    <li key={simIndex} className="text-sm text-[var(--text-primary)] flex items-start">
                                      <div className="w-2 h-2 bg-green-600 rounded-full mt-1.5 mr-2 flex-shrink-0" />
                                      {formatMarkdownText(similarity)}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <h6 className="font-medium text-red-800 mb-2">Differences</h6>
                                <ul className="space-y-1">
                                  {comparison.differences.map((difference, diffIndex) => (
                                    <li key={diffIndex} className="text-sm text-[var(--text-primary)] flex items-start">
                                      <div className="w-2 h-2 bg-red-600 rounded-full mt-1.5 mr-2 flex-shrink-0" />
                                      {formatMarkdownText(difference)}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Study Questions */}
                  {generatedNotes?.studyQuestions && generatedNotes.studyQuestions.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center">
                        <AlertCircle className="h-5 w-5 mr-2 text-red-600" />
                        Study Questions
                      </h4>
                      <div className="space-y-3">
                        {generatedNotes.studyQuestions.map((question, index) => (
                          <div key={index} className="bg-red-50 p-4 rounded-lg border-l-4 border-red-600">
                            <p className="text-[var(--text-primary)] font-medium">{formatMarkdownText(question)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>
          ) : isProcessing ? (
            /* Generating Notes — skeleton loading state */
            <div className="space-y-6">
              {/* Skeleton Header */}
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center mb-4">
                  <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-xl mr-4">
                    <Loader2 className="h-6 w-6 text-blue-600 dark:text-blue-400 animate-spin" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                      Generating Lecture Notes
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                      AI is analyzing your transcript. You can leave this page — your notes will be here when you come back.
                    </p>
                  </div>
                </div>
              </div>

              {/* Skeleton Notes Content */}
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)]">
                <div className="p-6 border-b border-[var(--border)]">
                  <div className="flex items-center">
                    <FileText className="h-5 w-5 mr-2 text-blue-600" />
                    <div className="h-5 w-48 bg-[var(--muted)] rounded animate-pulse" />
                  </div>
                </div>

                <div className="p-6 space-y-8">
                  {/* TL;DR Skeleton */}
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-[var(--bg-surface)] dark:to-[var(--bg-elevated)] border border-amber-200 dark:border-[var(--border)] rounded-xl p-6">
                    <div className="flex items-center mb-3">
                      <div className="w-5 h-5 mr-2 bg-amber-300 dark:bg-amber-700 rounded animate-pulse" />
                      <div className="h-5 w-48 bg-amber-200/60 dark:bg-[var(--muted)] rounded animate-pulse" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-4 bg-amber-200/60 dark:bg-[var(--muted)] rounded animate-pulse w-full" />
                      <div className="h-4 bg-amber-200/60 dark:bg-[var(--muted)] rounded animate-pulse w-3/4" />
                    </div>
                  </div>

                  {/* Summary Skeleton */}
                  <div>
                    <div className="flex items-center mb-4">
                      <div className="w-5 h-5 mr-2 bg-blue-300 dark:bg-blue-700 rounded animate-pulse" />
                      <div className="h-5 w-28 bg-blue-200/60 dark:bg-[var(--muted)] rounded animate-pulse" />
                    </div>
                    <div className="bg-blue-50 dark:bg-[var(--muted)] p-4 rounded-lg space-y-2">
                      <div className="h-4 bg-blue-200/60 dark:bg-[var(--border)] rounded animate-pulse w-full" />
                      <div className="h-4 bg-blue-200/60 dark:bg-[var(--border)] rounded animate-pulse w-full" />
                      <div className="h-4 bg-blue-200/60 dark:bg-[var(--border)] rounded animate-pulse w-5/6" />
                      <div className="h-4 bg-blue-200/60 dark:bg-[var(--border)] rounded animate-pulse w-2/3" />
                    </div>
                  </div>

                  {/* Key Points Skeleton */}
                  <div>
                    <div className="flex items-center mb-4">
                      <div className="w-5 h-5 mr-2 bg-green-300 dark:bg-green-700 rounded animate-pulse" />
                      <div className="h-5 w-28 bg-green-200/60 dark:bg-[var(--muted)] rounded animate-pulse" />
                    </div>
                    <div className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-start bg-green-50 dark:bg-[var(--muted)] p-3 rounded-lg">
                          <div className="w-6 h-6 bg-green-300 dark:bg-green-800 rounded-full flex-shrink-0 mr-3 mt-0.5 animate-pulse" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 bg-green-200/60 dark:bg-[var(--border)] rounded animate-pulse w-full" />
                            <div className="h-4 bg-green-200/60 dark:bg-[var(--border)] rounded animate-pulse w-2/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Study Questions Skeleton */}
                  <div>
                    <div className="flex items-center mb-4">
                      <div className="w-5 h-5 mr-2 bg-red-300 dark:bg-red-700 rounded animate-pulse" />
                      <div className="h-5 w-36 bg-red-200/60 dark:bg-[var(--muted)] rounded animate-pulse" />
                    </div>
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="bg-red-50 dark:bg-[var(--muted)] p-4 rounded-lg border-l-4 border-red-300 dark:border-red-800">
                          <div className="h-4 bg-red-200/60 dark:bg-[var(--border)] rounded animate-pulse w-full" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-700/50 rounded-xl p-4">
                  <div className="flex items-center">
                    <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 mr-3" />
                    <p className="text-red-800 dark:text-red-300">{error}</p>
                  </div>
                </div>
              )}
            </div>
          ) : transcriptResult ? (
            /* Transcript Review — full page */
            <div className="space-y-6">
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-xl mr-4">
                      <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                        Transcript Ready
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)]">
                        {transcriptResult.lectureTitle}
                        {transcriptResult.duration ? ` \u2022 ${Math.round(transcriptResult.duration / 60)} min` : ''}
                        {transcriptResult.language ? ` \u2022 ${transcriptResult.language}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (transcriptResult?.transcript) {
                        navigator.clipboard.writeText(transcriptResult.transcript);
                      }
                    }}
                    className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--muted)] rounded-lg transition-colors"
                    title="Copy transcript"
                  >
                    <Copy className="h-5 w-5" />
                  </button>
                </div>

                <div className="bg-[var(--muted)] rounded-lg p-4 max-h-[50vh] overflow-y-auto">
                  <div className="text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap text-sm">
                    {transcriptResult.transcript}
                  </div>
                </div>

                <p className="text-sm text-[var(--text-secondary)] mt-4">
                  Review the transcript above. If it looks accurate, click &quot;Generate Notes&quot; to create comprehensive lecture notes with AI.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={handleStartNew}
                  className="px-4 py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Start Over
                </button>
                <button
                  onClick={handleGenerateNotes}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center font-medium"
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Notes
                </button>
              </div>
            </div>
          ) : (
            /* Recording Section */
            <div className="space-y-6 sm:space-y-8">
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-4 sm:p-8">
                <div className="mb-6">
                  <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] flex items-center mb-4">
                    <Mic className="h-4 w-4 sm:h-5 sm:w-5 mr-2 text-red-600" />
                    <span className="hidden sm:inline">Record Live Lecture</span>
                    <span className="sm:hidden">Record Lecture</span>
                  </h2>
                </div>

                {/* Course Selection */}
                {!isRecording && !isFinalizing && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                      Select Course *
                    </label>
                    <select
                      value={selectedCourse}
                      onChange={(e) => setSelectedCourse(e.target.value)}
                      className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="">Choose a course...</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.name} ({course.course_code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Lecture Title */}
                {!isRecording && !isFinalizing && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                      Lecture Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={lectureTitle}
                      onChange={(e) => setLectureTitle(e.target.value)}
                      placeholder="e.g., Introduction to Machine Learning"
                      className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>
                )}

                {/* Live Recording Area */}
                <div className="mb-6">
                  <div className="space-y-4">
                    {!isRecording && !isFinalizing ? (
                      /* Ready to Record */
                      <div className="text-center py-8 border-2 border-dashed border-[var(--border)] rounded-xl">
                        <div className="flex flex-col items-center">
                          <div className="p-4 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
                            <Mic className="h-8 w-8 text-red-600 dark:text-red-400" />
                          </div>
                          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                            Ready to Record
                          </h3>
                          <p className="text-[var(--text-secondary)] mb-6">
                            Click the button below to start recording your lecture
                          </p>
                          <button
                            onClick={startRecording}
                            disabled={!selectedCourse || !lectureTitle.trim()}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50 transition-colors flex items-center"
                          >
                            <Mic className="h-4 w-4 mr-2" />
                            Start Recording
                          </button>
                          {(!selectedCourse || !lectureTitle.trim()) && (
                            <p className="text-sm text-red-500 mt-2">
                              Please select a course and enter a lecture title first
                            </p>
                          )}
                        </div>
                      </div>
                    ) : isRecording ? (
                      /* Recording in Progress */
                      <div className="bg-red-50 dark:bg-red-900/15 border-2 border-red-200 dark:border-red-700/50 rounded-xl p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="flex items-center mr-4">
                              <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse mr-2"></div>
                              <span className="text-red-800 dark:text-red-300 font-medium">Recording</span>
                            </div>
                            <div className="text-2xl font-mono text-red-800 dark:text-red-300">
                              {formatRecordingTime(recordingTime)}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 sm:space-x-3">
                            <button
                              onClick={stopRecording}
                              className="p-2 sm:px-4 sm:py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center"
                            >
                              <div className="w-4 h-4 bg-[var(--card)] rounded-sm sm:mr-2"></div>
                              <span className="hidden sm:inline">Stop</span>
                            </button>
                            <button
                              onClick={cancelRecording}
                              className="p-2 sm:px-4 sm:py-2 bg-[var(--muted)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--border)] transition-colors flex items-center"
                            >
                              <X className="h-5 w-5 sm:hidden" />
                              <span className="hidden sm:inline">Cancel</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : isFinalizing ? (
                      /* Finalizing */
                      <div className="bg-blue-50 dark:bg-blue-900/15 border-2 border-blue-200 dark:border-blue-700/50 rounded-xl p-6">
                        <div className="flex items-center mb-4">
                          <Loader2 className="h-5 w-5 text-blue-600 dark:text-blue-400 animate-spin mr-3" />
                          <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-300">
                            Processing Recording
                          </h3>
                        </div>
                        <p className="text-sm text-blue-700 dark:text-blue-400">
                          Transcribing your lecture...
                        </p>
                        {Object.keys(chunkSendingStatus).length > 0 && (
                          <div className="mt-3 flex items-center gap-2 flex-wrap">
                            {Object.entries(chunkSendingStatus).map(([idx, status]) => (
                              <div key={idx} className={`text-xs px-2 py-1 rounded-full ${
                                status === 'success' ? 'bg-green-100 text-green-700' :
                                status === 'sending' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                Chunk {parseInt(idx) + 1}: {status === 'success' ? 'Done' : status === 'sending' ? 'Processing...' : 'Failed'}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Error Display */}
                {error && (
                  <div className="bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-700/50 rounded-xl p-4 mt-6">
                    <div className="flex items-center">
                      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 mr-3" />
                      <p className="text-red-800 dark:text-red-300">{error}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </FeatureLock>
  );
}
