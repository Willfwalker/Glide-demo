'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CardBasedDocumentSelection } from '@/components/shared/CardBasedDocumentSelection';
import { DocumentCreationModal } from '@/components/shared/DocumentCreationModal';
import { CompactStepIndicator } from '@/components/shared/StepIndicator';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import GoogleAuthModal from '@/components/shared/GoogleAuthModal';
import { FlashcardStudySession } from '@/components/FlashcardStudySession';
import { FlashcardWriteMode } from '@/components/FlashcardWriteMode';
import { FlashcardTestMode } from '@/components/FlashcardTestMode';
import { getSetStudyStats } from '@/services/flashcardSetsService';
import { ManualFlashcardModal } from '@/components/ManualFlashcardModal';
import { CreateSetModal } from '@/components/CreateSetModal';
import { ShareFlashcardModal } from '@/components/ShareFlashcardModal';
import { EditSetModal } from '@/components/EditSetModal';
import {
  getAvailableCoursesForFlashcards,
  getCourseDocumentsForFlashcards,
  generateFlashcards,
  uploadFilesToCourse,
  getFavoriteCourses,
  getAllAssignmentsData,
  getCanvasCredentials
} from '@/services/api';
import {
  createFlashcardSet,
  getFlashcardSets,
  addFlashcardsToSet,
  deleteFlashcardSet,
  deleteFlashcard,
  updateFlashcard,
  getPublicFlashcardSets,
  shareFlashcardSet,
  extractSchoolName,
  toggleLikeFlashcardSet,
  copySharedSetToMySets,
  type Flashcard,
  type FlashcardSetWithCards,
  type SharedFlashcardSet
} from '@/services/flashcardSetsService';
import { useCustomAnalytics } from '@/hooks/useCustomAnalytics';
import { useStudyCenterTracking } from '@/hooks/usePageTracking';
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Play,
  Search,
  Trash2,
  Pencil,
  Check,
  X,
  PenLine,
  FileText,
  Share2,
  Library,
  School,
  Heart,
  Download,
  Filter
} from 'lucide-react';

// --- Interfaces ---

interface Document {
  id: string;
  name: string;
  type: 'note' | 'material' | 'lecture_notes' | 'guided_notes' | 'math_notes' | 'assignment' | 'study_guide' | 'practice_quiz';
  courseId: string;
  courseName: string;
  content?: string;
  dueDate?: string;
  points?: number;
  createdDate?: string;
  description?: string;
  size?: number;
  contentType?: string;
  url?: string;
  duration?: number;
  wordCount?: number;
}

interface CourseDocuments {
  notes: Document[];
  materials: Document[];
}

interface Course {
  id: string;
  name: string;
  code: string;
  term: string;
  isCurrent: boolean;
  totalDocuments?: number;
  documents?: CourseDocuments;
  isExpanded?: boolean;
  isLoading?: boolean;
}

type FlashcardType = 'vocab' | 'long-answer' | 'concept' | 'definition';

export default function FlashcardsPage() {
  const auth = useAuth();
  const user = (auth as any).user;

  // View State: 'home' (list sets), 'set' (view set), 'generate' (AI flow), 'study' (session)
  const [view, setView] = useState<'home' | 'set' | 'generate' | 'study'>('home');
  const [currentSet, setCurrentSet] = useState<FlashcardSetWithCards | null>(null);

  // --- Home View State ---
  const [flashcardSets, setFlashcardSets] = useState<FlashcardSetWithCards[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [showClassFilter, setShowClassFilter] = useState(false);
  const [filterSearchTerm, setFilterSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'your-sets' | 'library'>('your-sets');
  const [publicSets, setPublicSets] = useState<SharedFlashcardSet[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [userSchoolName, setUserSchoolName] = useState<string>('');
  const [showMySchoolOnly, setShowMySchoolOnly] = useState(true);
  const [savingSet, setSavingSet] = useState<string | null>(null); // shareCode of set being saved

  // --- Study View State ---
  type StudyMode = 'flashcards' | 'write' | 'test';
  const [studyMode, setStudyMode] = useState<StudyMode>('flashcards');
  const [studySession, setStudySession] = useState<{
    flashcards: Flashcard[];
    courseName: string;
    setId: string;
  } | null>(null);
  const [showModeSelector, setShowModeSelector] = useState(false);

  // --- Edit Card State ---
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');

  // --- Edit Generated Card State ---
  const [editingGeneratedCardId, setEditingGeneratedCardId] = useState<string | null>(null);
  const [editGeneratedFront, setEditGeneratedFront] = useState('');
  const [editGeneratedBack, setEditGeneratedBack] = useState('');

  // --- Create View State ---
  const [step, setStep] = useState<'select' | 'generate' | 'review'>('select');
  useStudyCenterTracking('flashcards');
  const { trackAITool, trackError } = useCustomAnalytics();
  const [selectedDocs, setSelectedDocs] = useState<Document[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [promptOnly, setPromptOnly] = useState(false);
  const [additionalContext, setAdditionalContext] = useState('');
  const [flashcardType, setFlashcardType] = useState<FlashcardType>('vocab');
  const [flashcardCount, setFlashcardCount] = useState<number>(10);
  const [generatedFlashcards, setGeneratedFlashcards] = useState<Flashcard[]>([]);
  const [loadingGenerate, setLoadingGenerate] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showDocumentCreationModal, setShowDocumentCreationModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showCreateSetModal, setShowCreateSetModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showEditSetModal, setShowEditSetModal] = useState(false);
  const [setToEdit, setSetToEdit] = useState<FlashcardSetWithCards | null>(null);

  // Step definitions for the indicator
  const steps = [
    { number: 1, label: 'Select Documents', shortLabel: 'Select' },
    { number: 2, label: 'Generate Cards', shortLabel: 'Generate' },
    { number: 3, label: 'Review & Save', shortLabel: 'Review' }
  ];

  // --- Effects ---

  useEffect(() => {
    if (user) {
      loadSavedFlashcards();
      loadAvailableCourses();
      loadUserSchoolName();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadUserSchoolName = async () => {
    try {
      const credentials = await getCanvasCredentials() as any;
      if (credentials?.canvasUrl) {
        const schoolName = extractSchoolName(credentials.canvasUrl);
        setUserSchoolName(schoolName);
      }
    } catch (error) {
      console.error('Error loading school name:', error);
    }
  };

  // --- Data Loading Functions ---

  const loadSavedFlashcards = async () => {
    if (!user?.uid) return;

    try {
      setLoadingSaved(true);
      // getFlashcardSets already loads flashcards for each set
      const sets = await getFlashcardSets(user.uid) as FlashcardSetWithCards[];
      setFlashcardSets(sets);
    } catch (error) {
      console.error('Error loading saved flashcards:', error);
    } finally {
      setLoadingSaved(false);
    }
  };

  const loadPublicSets = async (search?: string) => {
    try {
      setLoadingPublic(true);
      const sets = await getPublicFlashcardSets({ searchTerm: search });
      setPublicSets(sets);
    } catch (error) {
      console.error('Error loading public sets:', error);
    } finally {
      setLoadingPublic(false);
    }
  };

  const loadAvailableCourses = async () => {
    try {
      setLoadingDocs(true);

      // Fetch available courses (docs), favorite courses (list), and assignments (active courses)
      const [flashcardCoursesResponse, favoriteCoursesResponse, assignmentsResponse] = await Promise.all([
        getAvailableCoursesForFlashcards().catch(() => ({ success: false, courses: [] })) as any,
        getFavoriteCourses().catch(() => []) as any,
        getAllAssignmentsData(500, false).catch(() => ({ assignments: [] })) as any
      ]);

      const flashcardCourses = flashcardCoursesResponse.success ? flashcardCoursesResponse.courses : [];
      const favoriteCourses = Array.isArray(favoriteCoursesResponse) ? favoriteCoursesResponse : [];
      const assignments = assignmentsResponse.assignments || [];

      // Map favorite courses to the Course interface
      const mappedFavorites = favoriteCourses
        .filter((fav: any) => fav && fav.course_id)
        .map((fav: any) => ({
          id: fav.course_id.toString(),
          name: fav.display_name || fav.course_name,
          code: fav.course_code || '',
          documents: [],
          isExpanded: false,
          isLoading: false
        }));

      // Extract courses from assignments (logic from assignments/page.tsx)
      const assignmentCoursesMap = new Map();
      assignments.forEach((assignment: any) => {
        if (assignment.course_id) {
          const courseId = assignment.course_id.toString();
          // Find favorite name if available
          const favorite = favoriteCourses.find((fav: any) => fav.course_id === assignment.course_id);
          const displayName = favorite?.display_name || assignment.course_name || 'Unknown Course';

          if (!assignmentCoursesMap.has(courseId)) {
            assignmentCoursesMap.set(courseId, {
              id: courseId,
              name: displayName,
              code: assignment.course_code || '',
              documents: [],
              isExpanded: false,
              isLoading: false
            });
          }
        }
      });

      // Merge courses: Favorites -> Assignments -> Flashcard Courses (docs)
      const mergedCoursesMap = new Map();

      // 1. Add favorites
      mappedFavorites.forEach((course: any) => {
        mergedCoursesMap.set(course.id, course);
      });

      // 2. Add/Overwrite with Assignment courses (ensures we have all active courses)
      assignmentCoursesMap.forEach((course: any) => {
        const existing = mergedCoursesMap.get(course.id);
        mergedCoursesMap.set(course.id, {
          ...course,
          name: existing ? existing.name : course.name // Keep favorite name if exists
        });
      });

      // 3. Add/Overwrite with flashcard courses (preserving docs)
      flashcardCourses.forEach((course: any) => {
        const existing = mergedCoursesMap.get(course.id);
        mergedCoursesMap.set(course.id, {
          ...course,
          // If we have a favorite/assignment name, use it as it might be better formatted
          name: existing ? existing.name : course.name,
          isExpanded: false,
          isLoading: false
        });
      });

      setAvailableCourses(Array.from(mergedCoursesMap.values()));
    } catch (error) {
      console.error('Error loading courses:', error);
      // Don't clear courses here, keep whatever we managed to load
    } finally {
      setLoadingDocs(false);
    }
  };

  // --- Home View Handlers ---

  const handleStartStudySession = (set: FlashcardSetWithCards) => {
    setStudySession({
      flashcards: set.flashcards,
      courseName: set.title,
      setId: set.id
    });
    setView('study');
  };

  const handleOpenSet = (set: FlashcardSetWithCards) => {
    setCurrentSet(set);
    setView('set');
  };

  const handleCreateSet = async (name: string, courseId: string, courseName: string) => {
    if (!user?.uid) return;

    try {
      // Create the set in Firestore
      const newSet = await createFlashcardSet(user.uid, name, courseId, courseName);

      // All sets are public - share immediately
      const userName = user?.displayName || user?.email || 'Anonymous';
      let schoolName = userSchoolName || 'Unknown School';
      if (!schoolName || schoolName === 'Unknown School') {
        try {
          const credentials = await getCanvasCredentials() as any;
          if (credentials?.canvasUrl) {
            schoolName = extractSchoolName(credentials.canvasUrl);
          }
        } catch (e) {
          console.error('Error getting school name:', e);
        }
      }
      await shareFlashcardSet(user.uid, newSet.id, userName, schoolName, 'public');

      // Navigate to the new set
      setCurrentSet({
        ...newSet,
        flashcards: [],
        isShared: true,
        visibility: 'public'
      });
      setView('set');

      // Refresh the sets list
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error creating set:', error);
      alert('Failed to create set. Please try again.');
    }
  };

  const handleEditSet = (set: FlashcardSetWithCards, e: React.MouseEvent) => {
    e.stopPropagation();
    setSetToEdit(set);
    setShowEditSetModal(true);
  };

  const handleDeleteSet = async (setId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();

    if (!user?.uid) return;
    if (!confirm('Delete this set? This cannot be undone.')) return;

    try {
      await deleteFlashcardSet(user.uid, setId);

      // If we're viewing this set, go back to home
      if (currentSet?.id === setId) {
        setCurrentSet(null);
        setView('home');
      }

      // Refresh the list
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error deleting set:', error);
      alert('Failed to delete set.');
    }
  };

  const handleStartEditCard = (card: Flashcard) => {
    setEditingCardId(card.id);
    setEditFront(card.front);
    setEditBack(card.back);
  };

  const handleCancelEditCard = () => {
    setEditingCardId(null);
    setEditFront('');
    setEditBack('');
  };

  const handleSaveEditCard = async () => {
    if (!user?.uid || !currentSet || !editingCardId) return;

    try {
      await updateFlashcard(user.uid, currentSet.id, editingCardId, {
        front: editFront,
        back: editBack
      });

      // Update local state
      setCurrentSet(prev => prev ? {
        ...prev,
        flashcards: prev.flashcards.map(card =>
          card.id === editingCardId
            ? { ...card, front: editFront, back: editBack }
            : card
        )
      } : null);

      // Reset edit state
      handleCancelEditCard();

      // Refresh in background
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error updating flashcard:', error);
      alert('Failed to update card.');
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!user?.uid || !currentSet) return;
    if (!confirm('Delete this card?')) return;

    try {
      await deleteFlashcard(user.uid, currentSet.id, cardId);

      // Update local state
      setCurrentSet(prev => prev ? {
        ...prev,
        flashcards: prev.flashcards.filter(card => card.id !== cardId)
      } : null);

      // Refresh in background
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error deleting flashcard:', error);
      alert('Failed to delete card.');
    }
  };

  const filteredSets = flashcardSets.filter((set) => {
    if (selectedClassFilter !== 'all' && set.courseId !== selectedClassFilter) return false;

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        set.title.toLowerCase().includes(searchLower) ||
        set.courseName.toLowerCase().includes(searchLower) ||
        set.flashcards.some(card =>
          card.front.toLowerCase().includes(searchLower) ||
          card.back.toLowerCase().includes(searchLower)
        )
      );
    }

    return true;
  });

  // --- Create View Handlers ---

  const handleCourseExpand = async (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (!course) return;

    if (course.isExpanded) {
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isExpanded: false } : c
      ));
    } else {
      setAvailableCourses(prev => prev.map(c =>
        c.id === courseId ? { ...c, isLoading: true } : c
      ));

      try {
        const response = await getCourseDocumentsForFlashcards(courseId) as any;
        if (response.success) {
          setAvailableCourses(prev => prev.map(c =>
            c.id === courseId ? {
              ...c,
              documents: response.documents,
              totalDocuments: response.totalDocuments,
              isExpanded: true,
              isLoading: false
            } : c
          ));
        }
      } catch (error) {
        console.error(`Error loading documents for course ${courseId}:`, error);
        setAvailableCourses(prev => prev.map(c =>
          c.id === courseId ? { ...c, isLoading: false } : c
        ));
      }
    }
  };

  const handleDocumentToggle = (doc: Document) => {
    setSelectedDocs(prev => {
      const isSelected = prev.some(d => d.id === doc.id);
      if (isSelected) {
        return prev.filter(d => d.id !== doc.id);
      } else {
        return [...prev, doc];
      }
    });
  };

  const handleFileUpload = async (files: File[], courseId: string) => {
    try {
      const course = availableCourses.find(c => c.id === courseId);
      const courseName = course?.name || '';
      const result = await uploadFilesToCourse(files, courseId, courseName);

      if (result.success) {
        await handleCourseExpand(courseId);
        if (result.files && result.files.length > 0) {
          const newDocs = result.files.map(file => ({
            id: file.id,
            name: file.name,
            type: file.type as any,
            courseId: file.courseId,
            courseName: file.courseName,
            url: file.url,
            size: file.size,
            contentType: file.mimeType,
            createdDate: file.createdDate
          }));
          setSelectedDocs(prev => [...prev, ...newDocs]);
        }
        alert(`Successfully uploaded files to ${courseName}!`);
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Error uploading files:', error);
      if (error?.requiresAuth || error?.authUrl || error?.status === 401 || error?.message?.includes('GOOGLE_AUTH_EXPIRED')) {
        setShowGoogleAuthModal(true);
        return;
      }
      alert(`Failed to upload files: ${error.message}`);
    }
  };

  const generateFlashcardsFromDocs = async () => {
    if (!promptOnly && selectedDocs.length === 0) return;
    if (promptOnly && !additionalContext.trim()) return;

    try {
      setLoadingGenerate(true);
      setStep('generate');

      // Separate OCR docs (inline content) from regular Google Drive docs
      const ocrDocs = promptOnly ? [] : selectedDocs.filter(doc => doc.id.startsWith('ocr_') && doc.content);
      const regularDocs = promptOnly ? [] : selectedDocs.filter(doc => !doc.id.startsWith('ocr_') || !doc.content);
      const documentIds = regularDocs.map(doc => doc.id);
      const inlineDocuments = ocrDocs.map(doc => ({
        id: doc.id,
        name: doc.name,
        content: doc.content,
        type: doc.type,
        courseId: doc.courseId,
        courseName: doc.courseName
      }));
      const startTime = performance.now();

      const response = await generateFlashcards(
        { documentIds, flashcardType, count: flashcardCount, promptOnly, additionalContext: additionalContext.trim() || undefined, ...(inlineDocuments.length > 0 ? { inlineDocuments } : {}) }
      ) as any;
      const endTime = performance.now();

      if (response.success) {
        setGeneratedFlashcards(response.flashcards);
        setStep('review');

        const duration = endTime - startTime;
        trackAITool('flashcards', true, duration, {
          flashcardType,
          cardCount: response.flashcards?.length || 0,
          documentCount: selectedDocs.length
        });
      } else {
        throw new Error('Failed to generate flashcards');
      }
    } catch (error: any) {
      console.error('Error generating flashcards:', error);
      trackError('api_failure', '/api/flashcards/generate', error.message, {
        flashcardType,
        documentCount: selectedDocs.length
      });

      if (error?.message?.includes('Google OAuth required') || error?.message?.includes('GOOGLE_AUTH_EXPIRED')) {
        setShowGoogleAuthModal(true);
        setStep('select');
      } else {
        alert('Failed to generate flashcards. Please try again.');
        setStep('select');
      }
    } finally {
      setLoadingGenerate(false);
    }
  };

  const handleCreateManualFlashcards = async (flashcards: any[]) => {
    if (!user?.uid || !currentSet) return;

    try {
      // Add flashcards to the current set
      const addedCards = await addFlashcardsToSet(user.uid, currentSet.id, flashcards) as Flashcard[];

      // Update current set state with new cards
      setCurrentSet(prev => prev ? {
        ...prev,
        flashcards: [...prev.flashcards, ...addedCards],
        cardCount: prev.cardCount + addedCards.length
      } : null);

      // Refresh the sets list in background
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error creating manual flashcards:', error);
      throw error;
    }
  };

  const saveStarredFlashcards = async (saveAll: boolean = false) => {
    if (!user?.uid || !currentSet) return;

    const cardsToSave = saveAll ? generatedFlashcards : generatedFlashcards.filter(card => card.starred);
    if (cardsToSave.length === 0) return;

    try {
      setLoadingGenerate(true);

      // Add cards to the current set
      const addedCards = await addFlashcardsToSet(user.uid, currentSet.id, cardsToSave) as Flashcard[];

      // Update current set state
      setCurrentSet(prev => prev ? {
        ...prev,
        flashcards: [...prev.flashcards, ...addedCards],
        cardCount: prev.cardCount + addedCards.length
      } : null);

      alert(`Successfully saved ${cardsToSave.length} flashcards!`);

      // Reset and go back to set view
      setStep('select');
      setSelectedDocs([]);
      setGeneratedFlashcards([]);
      setView('set');

      // Refresh the sets list in background
      loadSavedFlashcards();
    } catch (error) {
      console.error('Error saving flashcards:', error);
      alert('Failed to save flashcards. Please try again.');
    } finally {
      setLoadingGenerate(false);
    }
  };

  // --- Render Helpers ---

  const handleTabChange = (tab: 'your-sets' | 'library') => {
    setActiveTab(tab);
    if (tab === 'library' && publicSets.length === 0) {
      loadPublicSets(searchTerm);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    if (activeTab === 'library') {
      loadPublicSets(value);
    }
  };

  const handleOpenSharedSet = (set: SharedFlashcardSet) => {
    window.location.href = `/study-center/flashcard-maker/shared/${set.shareCode}`;
  };

  const handleToggleLike = async (set: SharedFlashcardSet, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user?.uid) return;

    const isCurrentlyLiked = set.likedBy?.includes(user.uid);

    // Optimistic update
    setPublicSets(prev => prev.map(s =>
      s.shareCode === set.shareCode
        ? {
            ...s,
            likeCount: isCurrentlyLiked ? s.likeCount - 1 : s.likeCount + 1,
            likedBy: isCurrentlyLiked
              ? s.likedBy.filter(id => id !== user.uid)
              : [...(s.likedBy || []), user.uid]
          }
        : s
    ));

    try {
      await toggleLikeFlashcardSet(set.shareCode, user.uid);
    } catch (error) {
      console.error('Error toggling like:', error);
      // Revert optimistic update on error
      setPublicSets(prev => prev.map(s =>
        s.shareCode === set.shareCode
          ? {
              ...s,
              likeCount: isCurrentlyLiked ? s.likeCount + 1 : s.likeCount - 1,
              likedBy: isCurrentlyLiked
                ? [...(s.likedBy || []), user.uid]
                : s.likedBy.filter(id => id !== user.uid)
            }
          : s
      ));
    }
  };

  const handleSaveToMySets = async (set: SharedFlashcardSet, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user?.uid) return;

    // Check if user is trying to save their own set
    if (set.ownerId === user.uid) {
      alert('This is already your set!');
      return;
    }

    try {
      setSavingSet(set.shareCode);
      await copySharedSetToMySets(user.uid, set.shareCode);
      alert(`"${set.title}" has been saved to your sets!`);
      loadSavedFlashcards(); // Refresh the user's sets
    } catch (error) {
      console.error('Error saving set:', error);
      alert('Failed to save set. Please try again.');
    } finally {
      setSavingSet(null);
    }
  };

  // Filter public sets based on search and school filter
  const filteredPublicSets = publicSets.filter(set => {
    // Apply school filter first
    if (showMySchoolOnly && userSchoolName && set.schoolName.toLowerCase() !== userSchoolName.toLowerCase()) {
      return false;
    }

    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      set.title.toLowerCase().includes(search) ||
      set.courseName.toLowerCase().includes(search) ||
      set.schoolName.toLowerCase().includes(search) ||
      set.ownerName.toLowerCase().includes(search)
    );
  });

  // Group library sets by course when school filter is on
  const librarySetsGroupedByCourse = filteredPublicSets.reduce((acc, set) => {
    const courseName = set.courseName || 'Uncategorized';
    if (!acc[courseName]) {
      acc[courseName] = [];
    }
    acc[courseName].push(set);
    return acc;
  }, {} as Record<string, SharedFlashcardSet[]>);

  const libraryCourseNames = Object.keys(librarySetsGroupedByCourse).sort();

  const renderHome = () => {
    // Group sets by course
    const setsByCourse = filteredSets.reduce((acc, set) => {
      const courseName = set.courseName || 'Uncategorized';
      if (!acc[courseName]) {
        acc[courseName] = [];
      }
      acc[courseName].push(set);
      return acc;
    }, {} as Record<string, typeof filteredSets>);

    const courseNames = Object.keys(setsByCourse).sort();

    return (
      <div className="h-full px-4 sm:px-0">
        <div className="max-w-7xl mx-auto bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 sm:p-6 min-h-[calc(100vh-12rem)]">
          {/* Search and Add */}
          <div className="flex items-center gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] w-4 h-4" />
            <input
              type="text"
              placeholder={activeTab === 'library' ? 'Search sets, courses, or schools...' : 'Search your sets...'}
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[var(--muted)] border-0 rounded-lg text-sm focus:ring-2 focus:ring-[var(--glide-blue)] focus:bg-[var(--card)] outline-none transition-all"
            />
          </div>
          {activeTab === 'your-sets' && (
            <>
              {/* Filter dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowClassFilter(!showClassFilter)}
                  className="flex items-center gap-2 px-3 py-2 hover:bg-[var(--muted)] rounded-lg transition-colors flex-shrink-0 cursor-pointer"
                  title="Filter by class"
                >
                  <Filter className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span className="text-sm text-[var(--text-secondary)]">Filter</span>
                </button>
                {showClassFilter && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => {
                        setShowClassFilter(false);
                        setFilterSearchTerm('');
                      }}
                    />
                    <div className="absolute right-0 top-full mt-2 w-64 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] py-2 z-20 max-h-80 overflow-hidden flex flex-col">
                      {/* Search input */}
                      <div className="px-3 pb-2 border-b border-[var(--border)]">
                        <input
                          type="text"
                          placeholder="Search classes..."
                          value={filterSearchTerm}
                          onChange={(e) => setFilterSearchTerm(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[var(--muted)] border-0 rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] outline-none transition-all"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>

                      {/* Scrollable list */}
                      <div className="overflow-y-auto">
                        <button
                          onClick={() => {
                            setSelectedClassFilter('all');
                            setShowClassFilter(false);
                            setFilterSearchTerm('');
                          }}
                          className={`w-full px-4 py-2 text-left text-sm hover:bg-[var(--muted)] transition-colors ${
                            selectedClassFilter === 'all' ? 'text-[var(--glide-blue)] font-medium' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          All Classes
                        </button>
                        {courseNames
                          .filter(courseName => courseName.toLowerCase().includes(filterSearchTerm.toLowerCase()))
                          .map((courseName) => (
                            <button
                              key={courseName}
                              onClick={() => {
                                setSelectedClassFilter(courseName);
                                setShowClassFilter(false);
                                setFilterSearchTerm('');
                              }}
                              className={`w-full px-4 py-2 text-left text-sm hover:bg-[var(--muted)] transition-colors ${
                                selectedClassFilter === courseName ? 'text-[var(--glide-blue)] font-medium' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {courseName}
                            </button>
                          ))}
                        {courseNames.filter(courseName => courseName.toLowerCase().includes(filterSearchTerm.toLowerCase())).length === 0 && filterSearchTerm && (
                          <div className="px-4 py-2 text-sm text-[var(--text-secondary)]">No classes found</div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Create button */}
              <div className="relative group">
                <button
                  onClick={() => setShowCreateSetModal(true)}
                  className="p-2 hover:bg-[var(--muted)] rounded-lg transition-colors flex-shrink-0 cursor-pointer"
                >
                  <Plus className="w-5 h-5 text-[var(--glide-blue)]" />
                </button>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  Create new set
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-800" />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Tab Toggle */}
        <div className="relative flex p-1 bg-[var(--muted)] rounded-lg mb-6 w-fit">
          {/* Sliding indicator */}
          <div
            className={`absolute top-1 bottom-1 bg-[var(--card)] rounded-md shadow-sm transition-all duration-300 ease-out ${
              activeTab === 'your-sets' ? 'left-1 w-[88px]' : 'left-[93px] w-[100px]'
            }`}
          />
          <button
            onClick={() => handleTabChange('your-sets')}
            className={`relative z-10 px-3 py-2 text-sm font-medium rounded-md transition-colors duration-200 cursor-pointer ${
              activeTab === 'your-sets'
                ? 'text-[var(--primary-color)]'
                : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
            }`}
          >
            Your Sets
          </button>
          <button
            onClick={() => handleTabChange('library')}
            className={`relative z-10 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-200 flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'library'
                ? 'text-[var(--primary-color)]'
                : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)]'
            }`}
          >
            <Library className="w-4 h-4" />
            Library
          </button>
        </div>

        {/* Your Sets Tab */}
        {activeTab === 'your-sets' && (
          <>
            {loadingSaved ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--glide-blue)]" />
              </div>
            ) : filteredSets.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-[var(--secondary-color)] mb-4">
                  {flashcardSets.length === 0 ? 'No sets yet' : 'No results'}
                </p>
                {flashcardSets.length === 0 && (
                  <button
                    onClick={() => setShowCreateSetModal(true)}
                    className="text-[var(--glide-blue)] font-medium hover:underline"
                  >
                    Create your first set
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {courseNames
                  .filter(courseName => selectedClassFilter === 'all' || selectedClassFilter === courseName)
                  .map((courseName) => {
                    const courseSets = setsByCourse[courseName];
                    return (
                      <div key={courseName}>
                        {/* Course header */}
                        <div className="flex items-center justify-between mb-3">
                          <h2 className="text-sm font-semibold text-[var(--primary-color)]">
                            {courseName}
                          </h2>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {courseSets.length} {courseSets.length === 1 ? 'set' : 'sets'}
                          </span>
                        </div>

                        {/* Sets grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                          {courseSets.map((set) => {
                            const stats = getSetStudyStats(set.flashcards);
                            return (
                              <div
                                key={set.id}
                                onClick={() => handleOpenSet(set)}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  handleDeleteSet(set.id);
                                }}
                                className="group bg-[var(--muted)] border border-[var(--border)] rounded-xl p-3 cursor-pointer hover:border-[var(--glide-blue)] hover:shadow-sm transition-all relative"
                              >
                                {/* Edit and Delete buttons - appear on hover */}
                                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all z-10">
                                  <button
                                    onClick={(e) => handleEditSet(set, e)}
                                    className="p-1.5 rounded-lg hover:bg-[var(--muted)] bg-[var(--card)] transition-all shadow-sm cursor-pointer"
                                    title="Edit"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-[var(--glide-blue)]" />
                                  </button>
                                  <button
                                    onClick={(e) => handleDeleteSet(set.id, e)}
                                    className="p-1.5 rounded-lg hover:bg-[var(--muted)] bg-[var(--card)] transition-all shadow-sm cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-red-500" />
                                  </button>
                                </div>

                                {/* Title */}
                                <h3 className="font-semibold text-[var(--primary-color)] text-sm mb-2 pr-16 line-clamp-2">
                                  {set.title}
                                </h3>

                                {/* Card count */}
                                <div className="text-xs text-[var(--secondary-color)] mb-2">
                                  {set.flashcards.length} {set.flashcards.length === 1 ? 'card' : 'cards'}
                                </div>

                                {/* Progress bar */}
                                {set.flashcards.length > 0 && stats.masteryPercentage > 0 && (
                                  <div className="space-y-1">
                                    <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                                      <div
                                        className={`h-full transition-all duration-300 ${
                                          stats.masteryPercentage >= 80 ? 'bg-green-500' :
                                          stats.masteryPercentage >= 50 ? 'bg-yellow-500' :
                                          'bg-blue-500'
                                        }`}
                                        style={{ width: `${stats.masteryPercentage}%` }}
                                      />
                                    </div>
                                    <span className="text-xs text-[var(--text-secondary)]">
                                      {stats.masteryPercentage}% mastered
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </>
        )}

        {/* Library Tab */}
        {activeTab === 'library' && (
          <>
            {/* School filter toggle */}
            {userSchoolName && (
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setShowMySchoolOnly(!showMySchoolOnly)}
                  className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                    showMySchoolOnly
                      ? 'bg-[var(--glide-blue)] text-white'
                      : 'bg-[var(--muted)] text-[var(--text-secondary)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <Filter className="w-4 h-4" />
                  {showMySchoolOnly ? `${userSchoolName} only` : 'All schools'}
                </button>
                {showMySchoolOnly && (
                  <span className="text-xs text-[var(--text-secondary)]">
                    Showing sets from your school
                  </span>
                )}
              </div>
            )}

            {loadingPublic ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--glide-blue)]" />
              </div>
            ) : filteredPublicSets.length === 0 ? (
              <div className="text-center py-20">
                <Library className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-4" />
                <p className="text-[var(--secondary-color)] mb-2">
                  {searchTerm ? 'No sets found' : 'No public sets yet'}
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  {searchTerm
                    ? 'Try a different search term'
                    : 'Be the first to share your flashcards!'}
                </p>
              </div>
            ) : showMySchoolOnly && userSchoolName ? (
              // Grouped by course when school filter is on
              <div className="space-y-6">
                {libraryCourseNames.map((courseName) => {
                  const courseSets = librarySetsGroupedByCourse[courseName];
                  return (
                    <div key={courseName}>
                      {/* Course header */}
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-sm font-semibold text-[var(--primary-color)]">
                          {courseName}
                        </h2>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {courseSets.length} {courseSets.length === 1 ? 'set' : 'sets'}
                        </span>
                      </div>

                      {/* Sets grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {courseSets.map((set) => {
                          const isLiked = user?.uid && set.likedBy?.includes(user.uid);
                          return (
                            <div
                              key={set.shareCode}
                              onClick={() => handleOpenSharedSet(set)}
                              className="group bg-[var(--muted)] border border-[var(--border)] rounded-xl p-3 cursor-pointer hover:border-[var(--glide-blue)] hover:shadow-sm transition-all relative"
                            >
                              {/* Action buttons */}
                              <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all z-10">
                                {set.ownerId !== user?.uid && (
                                  <button
                                    onClick={(e) => handleSaveToMySets(set, e)}
                                    disabled={savingSet === set.shareCode}
                                    className="p-1.5 rounded-lg hover:bg-[var(--muted)] bg-[var(--card)] text-[var(--text-secondary)] hover:text-[var(--glide-blue)] transition-all shadow-sm"
                                    title="Save to My Sets"
                                  >
                                    {savingSet === set.shareCode ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Download className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                                <button
                                  onClick={(e) => handleToggleLike(set, e)}
                                  className={`p-1.5 rounded-lg transition-all shadow-sm ${
                                    isLiked
                                      ? 'bg-red-50 text-red-500'
                                      : 'bg-[var(--card)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:text-red-500'
                                  }`}
                                  title={isLiked ? 'Unlike' : 'Like'}
                                >
                                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                                </button>
                              </div>

                              {/* Title */}
                              <h3 className="font-semibold text-[var(--primary-color)] text-sm mb-2 pr-16 line-clamp-2">
                                {set.title}
                              </h3>

                              {/* Card count and likes */}
                              <div className="flex items-center gap-2 text-xs text-[var(--secondary-color)] mb-2">
                                <span>{set.cardCount} {set.cardCount === 1 ? 'card' : 'cards'}</span>
                                {set.likeCount > 0 && (
                                  <>
                                    <span>•</span>
                                    <span className="flex items-center gap-0.5 text-red-500">
                                      <Heart className="w-3 h-3 fill-current" />
                                      {set.likeCount}
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* School */}
                              <div className="pt-2 border-t border-[var(--border)]">
                                <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1 truncate">
                                  <School className="w-3 h-3 flex-shrink-0" />
                                  {set.schoolName}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              // Flat grid when showing all schools
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredPublicSets.map((set) => {
                  const isLiked = user?.uid && set.likedBy?.includes(user.uid);
                  return (
                    <div
                      key={set.shareCode}
                      onClick={() => handleOpenSharedSet(set)}
                      className="group bg-[var(--muted)] border border-[var(--border)] rounded-xl p-3 cursor-pointer hover:border-[var(--glide-blue)] hover:shadow-sm transition-all relative"
                    >
                      {/* Course label */}
                      <div className="mb-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{set.courseName}</span>
                      </div>

                      {/* Action buttons */}
                      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all z-10">
                        {set.ownerId !== user?.uid && (
                          <button
                            onClick={(e) => handleSaveToMySets(set, e)}
                            disabled={savingSet === set.shareCode}
                            className="p-1.5 rounded-lg hover:bg-[var(--muted)] bg-[var(--card)] text-[var(--text-secondary)] hover:text-[var(--glide-blue)] transition-all shadow-sm"
                            title="Save to My Sets"
                          >
                            {savingSet === set.shareCode ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          onClick={(e) => handleToggleLike(set, e)}
                          className={`p-1.5 rounded-lg transition-all shadow-sm ${
                            isLiked
                              ? 'bg-red-50 text-red-500'
                              : 'bg-[var(--card)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:text-red-500'
                          }`}
                          title={isLiked ? 'Unlike' : 'Like'}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {/* Title */}
                      <h3 className="font-semibold text-[var(--primary-color)] text-sm mb-2 pr-16 line-clamp-2">
                        {set.title}
                      </h3>

                      {/* Card count and likes */}
                      <div className="flex items-center gap-2 text-xs text-[var(--secondary-color)] mb-2">
                        <span>{set.cardCount} {set.cardCount === 1 ? 'card' : 'cards'}</span>
                        {set.likeCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 text-red-500">
                              <Heart className="w-3 h-3 fill-current" />
                              {set.likeCount}
                            </span>
                          </>
                        )}
                      </div>

                      {/* School */}
                      <div className="pt-2 border-t border-[var(--border)]">
                        <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1 truncate">
                          <School className="w-3 h-3 flex-shrink-0" />
                          {set.schoolName}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
        </div>
      </div>
    );
  };

  const renderSetView = () => (
    <div className="h-full px-4 sm:px-0">
      <div className="max-w-7xl mx-auto bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 sm:p-6 min-h-[calc(100vh-12rem)]">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center">
          <button
            onClick={() => setView('home')}
            className="mr-3 p-1 hover:bg-[var(--muted)] rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-[var(--secondary-color)]" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--primary-color)]">{currentSet?.title}</h1>
            <p className="text-sm text-[var(--secondary-color)]">
              {currentSet?.flashcards.length} {currentSet?.flashcards.length === 1 ? 'card' : 'cards'}
            </p>
          </div>
        </div>

        {/* Share and Study buttons */}
        <div className="flex items-center gap-2 pl-9 sm:pl-0">
          {/* Share button */}
          <button
            onClick={() => setShowShareModal(true)}
            className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              currentSet?.isShared
                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                : 'bg-[var(--muted)] text-[var(--text-primary)] hover:bg-[var(--muted)]'
            }`}
          >
            <Share2 className="w-4 h-4 mr-1.5" />
            {currentSet?.isShared ? 'Shared' : 'Share'}
          </button>

          {/* Study button with mode selector */}
          {currentSet?.flashcards.length ? (
            <div className="relative">
              <button
                onClick={() => setShowModeSelector(!showModeSelector)}
                className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Play className="w-4 h-4 mr-1.5" />
                Study
                <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${showModeSelector ? 'rotate-90' : ''}`} />
              </button>

            {/* Mode selector dropdown */}
            {showModeSelector && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] py-2 z-50">
                <button
                  onClick={() => {
                    setStudyMode('flashcards');
                    handleStartStudySession(currentSet);
                    setShowModeSelector(false);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                >
                  <Play className="w-4 h-4 text-[var(--glide-blue)]" />
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">Flashcards</div>
                    <div className="text-xs text-[var(--text-secondary)]">Swipe through cards</div>
                  </div>
                </button>
                <button
                  onClick={() => {
                    setStudyMode('write');
                    handleStartStudySession(currentSet);
                    setShowModeSelector(false);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                >
                  <PenLine className="w-4 h-4 text-green-500" />
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">Write</div>
                    <div className="text-xs text-[var(--text-secondary)]">Type your answers</div>
                  </div>
                </button>
                <button
                  onClick={() => {
                    setStudyMode('test');
                    handleStartStudySession(currentSet);
                    setShowModeSelector(false);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--muted)] flex items-center gap-3"
                >
                  <FileText className="w-4 h-4 text-purple-500" />
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">Test</div>
                    <div className="text-xs text-[var(--text-secondary)]">Multiple choice quiz</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        ) : null}
        </div>
      </div>

      {/* Add cards options */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setShowManualModal(true)}
          className="flex-1 py-3 text-sm font-medium text-[var(--glide-blue)] bg-[var(--muted)] rounded-lg hover:bg-[var(--border)] transition-colors"
        >
          + Add manually
        </button>
        <button
          onClick={() => {
            setStep('select');
            setView('generate');
          }}
          className="flex-1 py-3 text-sm font-medium text-[var(--glide-blue)] bg-[var(--muted)] rounded-lg hover:bg-[var(--border)] transition-colors"
        >
          <Sparkles className="w-4 h-4 inline mr-1" />
          Generate with AI
        </button>
      </div>

      {/* Cards header */}
      <h2 className="text-sm font-medium text-[var(--secondary-color)] mb-3">
        Cards in this set
      </h2>

      {/* Cards list */}
      {currentSet?.flashcards.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[var(--secondary-color)]">No cards yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {currentSet?.flashcards.map((card, index) => (
            <div
              key={card.id || index}
              className="group bg-[var(--card)] p-4 rounded-xl border border-[var(--border)] hover:border-[var(--border)] transition-colors relative"
            >
              {editingCardId === card.id ? (
                // Edit mode
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-[var(--secondary-color)] mb-1">Front</label>
                    <input
                      type="text"
                      value={editFront}
                      onChange={(e) => setEditFront(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent outline-none"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--secondary-color)] mb-1">Back</label>
                    <textarea
                      value={editBack}
                      onChange={(e) => setEditBack(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent outline-none resize-none"
                      rows={3}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleCancelEditCard}
                      className="p-2 text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleSaveEditCard}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                // View mode
                <>
                  <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={() => handleStartEditCard(card)}
                      className="p-1.5 rounded-lg hover:bg-[var(--muted)] cursor-pointer"
                      title="Edit card"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-[var(--glide-blue)]" />
                    </button>
                    <button
                      onClick={() => handleDeleteCard(card.id)}
                      className="p-1.5 rounded-lg hover:bg-[var(--muted)] cursor-pointer"
                      title="Delete card"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-red-500" />
                    </button>
                  </div>
                  <p className="font-medium text-[var(--primary-color)] text-sm mb-1 pr-16">{card.front}</p>
                  <p className="text-[var(--secondary-color)] text-sm">{card.back}</p>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      </div>
    </div>
  );

  const renderGenerate = () => (
    <div className="h-full px-4 sm:px-0">
      <div className="max-w-7xl mx-auto bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 sm:p-6 min-h-[calc(100vh-12rem)]">
        <div className="flex items-center mb-6">
          <button
            onClick={() => setView('set')}
            className="mr-4 p-2 hover:bg-[var(--muted)] rounded-full transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-[var(--secondary-color)]" />
          </button>
          <h1 className="text-2xl font-bold text-[var(--primary-color)]">Generate Flashcards</h1>
        </div>

        <CompactStepIndicator
          currentStep={step === 'select' ? 1 : step === 'generate' ? 2 : 3}
          steps={steps}
        />

        <div className="mt-8">
        {step === 'select' && (
          <div className="space-y-6">
            <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
              <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                Configuration
              </h3>

              <div className="mb-6">
                <label className="block text-sm font-medium text-[var(--secondary-color)] mb-3">Flashcard Type</label>
                <SegmentedControl
                  options={[
                    { value: 'vocab', label: 'Vocabulary', shortLabel: 'Vocab', desc: 'Terms and definitions' },
                    { value: 'long-answer', label: 'Long Answer', shortLabel: 'Long', desc: 'Detailed explanations' },
                    { value: 'concept', label: 'Concepts', shortLabel: 'Concept', desc: 'Key ideas and principles' },
                    { value: 'definition', label: 'Definitions', shortLabel: 'Define', desc: 'Quick definitions' }
                  ]}
                  value={flashcardType}
                  onChange={(value) => setFlashcardType(value as FlashcardType)}
                  columns={4}
                  mobileColumns={2}
                  showDescription={true}
                />
              </div>

              <div className="pt-6 border-t border-[var(--border)]">
                <div className="flex items-center justify-between mb-4">
                  <label className="text-sm font-medium text-[var(--primary-color)]">
                    Number of Cards
                  </label>
                  <span className="text-xl font-bold text-[var(--glide-blue)]">
                    {flashcardCount}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="50"
                  step="1"
                  value={flashcardCount}
                  onChange={(e) => setFlashcardCount(parseInt(e.target.value))}
                  className="w-full h-2 bg-[var(--muted)] rounded-lg appearance-none cursor-pointer accent-[var(--glide-blue)]"
                  style={{ cursor: 'pointer' }}
                />
                <div className="flex justify-between text-xs text-[var(--text-secondary)] mt-2">
                  <span>1</span>
                  <span>50</span>
                </div>
              </div>
            </div>

            <CardBasedDocumentSelection
              availableCourses={availableCourses}
              selectedDocs={selectedDocs}
              onDocumentToggle={handleDocumentToggle}
              onCourseExpand={handleCourseExpand}
              loading={loadingDocs}
              onFileUpload={handleFileUpload}
              onScanNotes={(courseId) => window.location.href = `/study-center/ocr-scanner?courseId=${courseId}`}
              onCreateDocument={() => setShowDocumentCreationModal(true)}
              promptOnly={promptOnly}
              onPromptOnlyChange={setPromptOnly}
              additionalContext={additionalContext}
              onAdditionalContextChange={setAdditionalContext}
            />

            <div className="flex justify-center pt-4">
              <button
                onClick={generateFlashcardsFromDocs}
                disabled={promptOnly ? !additionalContext.trim() : selectedDocs.length === 0}
                className="flex items-center justify-center w-full sm:w-auto px-8 py-4 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md font-semibold text-lg"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                {promptOnly ? 'Generate from Prompt' : `Generate Flashcards (${selectedDocs.length} docs)`}
              </button>
            </div>
          </div>
        )}

        {step === 'generate' && (
          <div className="text-center py-20">
            <div className="mb-8 relative">
              <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-20"></div>
              <Loader2 className="w-16 h-16 animate-spin text-[var(--glide-blue)] mx-auto relative z-10" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-3">
              Generating Your Flashcards
            </h2>
            <p className="text-[var(--secondary-color)] max-w-md mx-auto">
              Our AI is analyzing your documents to create comprehensive {flashcardType} flashcards. This usually takes about 10-20 seconds.
            </p>
          </div>
        )}

        {step === 'review' && generatedFlashcards.length > 0 && (
          <div className="space-y-6">
            {/* Header */}
            <div className="text-center">
              <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
                Review Generated Cards
              </h2>
              <p className="text-[var(--secondary-color)]">
                {generatedFlashcards.length} cards generated • Edit or remove any you don&apos;t want
              </p>
            </div>

            {/* Cards List */}
            <div className="max-w-3xl mx-auto space-y-3">
              {generatedFlashcards.map((card, index) => (
                <div
                  key={card.id}
                  className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start gap-4">
                    <span className="flex-shrink-0 w-8 h-8 bg-[var(--muted)] rounded-full flex items-center justify-center text-sm font-medium text-[var(--text-secondary)]">
                      {index + 1}
                    </span>
                    {editingGeneratedCardId === card.id ? (
                      <div className="flex-1 min-w-0 space-y-2">
                        <input
                          type="text"
                          value={editGeneratedFront}
                          onChange={(e) => setEditGeneratedFront(e.target.value)}
                          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-[var(--primary-color)] font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                          placeholder="Front"
                        />
                        <textarea
                          value={editGeneratedBack}
                          onChange={(e) => setEditGeneratedBack(e.target.value)}
                          className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-[var(--secondary-color)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] resize-none"
                          rows={3}
                          placeholder="Back"
                        />
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-[var(--primary-color)] mb-2">
                          {card.front}
                        </p>
                        <p className="text-[var(--secondary-color)] text-sm">
                          {card.back}
                        </p>
                      </div>
                    )}
                    <div className="flex-shrink-0 flex items-center gap-1">
                      {editingGeneratedCardId === card.id ? (
                        <>
                          <button
                            onClick={() => setEditingGeneratedCardId(null)}
                            className="p-2 text-[var(--text-secondary)] hover:text-red-500 hover:bg-[var(--muted)] rounded-lg transition-colors"
                            title="Cancel edit"
                          >
                            <X className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => {
                              setGeneratedFlashcards(prev => prev.map(c =>
                                c.id === card.id
                                  ? { ...c, front: editGeneratedFront, back: editGeneratedBack }
                                  : c
                              ));
                              setEditingGeneratedCardId(null);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:text-green-500 hover:bg-[var(--muted)] rounded-lg transition-colors"
                            title="Save edit"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingGeneratedCardId(card.id);
                              setEditGeneratedFront(card.front);
                              setEditGeneratedBack(card.back);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:text-[var(--glide-blue)] hover:bg-[var(--muted)] rounded-lg transition-colors"
                            title="Edit card"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setGeneratedFlashcards(prev => prev.filter(c => c.id !== card.id));
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:text-red-500 hover:bg-[var(--muted)] rounded-lg transition-colors"
                            title="Remove card"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-center gap-4 pt-6 border-t border-[var(--border)]">
              <button
                onClick={() => setStep('select')}
                className="px-6 py-3 text-[var(--secondary-color)] hover:bg-[var(--muted)] rounded-xl transition-colors font-medium"
              >
                Discard & Start Over
              </button>
              <button
                onClick={() => saveStarredFlashcards(true)}
                disabled={generatedFlashcards.length === 0 || loadingGenerate}
                className="flex items-center px-8 py-3 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md font-semibold"
              >
                {loadingGenerate ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <Check className="w-5 h-5 mr-2" />
                )}
                Approve & Save {generatedFlashcards.length} Cards
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );

  // --- Main Render ---

  if (view === 'study' && studySession) {
    const handleStudyClose = () => {
      setView('home');
      setShowModeSelector(false);
    };

    const handleSessionComplete = () => {
      loadSavedFlashcards();
    };

    if (studyMode === 'write') {
      return (
        <FlashcardWriteMode
          flashcards={studySession.flashcards}
          courseName={studySession.courseName}
          setId={studySession.setId}
          userId={user?.uid}
          onClose={handleStudyClose}
          onSessionComplete={handleSessionComplete}
        />
      );
    }

    if (studyMode === 'test') {
      return (
        <FlashcardTestMode
          flashcards={studySession.flashcards}
          courseName={studySession.courseName}
          setId={studySession.setId}
          userId={user?.uid}
          onClose={handleStudyClose}
          onSessionComplete={handleSessionComplete}
        />
      );
    }

    return (
      <FlashcardStudySession
        flashcards={studySession.flashcards}
        courseName={studySession.courseName}
        setId={studySession.setId}
        userId={user?.uid}
        onClose={handleStudyClose}
        onSessionComplete={handleSessionComplete}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Flashcards" />
      <Breadcrumb />

      <div className="p-0 sm:p-8">
        {view === 'home' && renderHome()}
        {view === 'set' && renderSetView()}
        {view === 'generate' && renderGenerate()}
      </div>

      <GoogleAuthModal
        isOpen={showGoogleAuthModal}
        onClose={() => setShowGoogleAuthModal(false)}
        onSuccess={() => {
          if (showDocumentCreationModal) setShowDocumentCreationModal(true);
          else generateFlashcardsFromDocs();
        }}
        title="Google Authentication Required"
        description="To generate flashcards from your Google Docs, please authenticate with Google to allow access to your documents."
      />

      <DocumentCreationModal
        open={showDocumentCreationModal}
        onOpenChange={setShowDocumentCreationModal}
        onDocumentCreated={loadAvailableCourses}
        availableCourses={availableCourses}
        onGoogleAuthRequired={() => setShowGoogleAuthModal(true)}
        useAIToolsAPI={true}
      />

      <CreateSetModal
        isOpen={showCreateSetModal}
        onClose={() => setShowCreateSetModal(false)}
        onCreate={handleCreateSet}
        availableCourses={availableCourses}
      />

      <ManualFlashcardModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSave={async (flashcards) => {
          if (currentSet) {
            await handleCreateManualFlashcards(flashcards);
          }
        }}
      />

      <ShareFlashcardModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        set={currentSet}
        userId={user?.uid || ''}
        userName={user?.displayName || user?.email || 'Anonymous'}
        onShareStatusChange={loadSavedFlashcards}
      />

      <EditSetModal
        isOpen={showEditSetModal}
        onClose={() => {
          setShowEditSetModal(false);
          setSetToEdit(null);
        }}
        set={setToEdit}
        userId={user?.uid || ''}
        onUpdate={loadSavedFlashcards}
      />
    </div>
  );
}
