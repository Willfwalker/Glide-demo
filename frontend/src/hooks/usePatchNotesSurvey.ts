'use client';

import { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/config/firebase.js';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { TEST_MODE_ENABLED } from '@/config/testSchools';

export interface PatchNotesSurveyData {
  rating: number;
  usedTools: string[];
  wouldUseLectureNotetaker: string;
  feedback: string;
  completedAt: any;
  version: string; // Version of patch notes (e.g., "2024-01")
}

interface UsePatchNotesSurveyReturn {
  hasCompletedSurvey: boolean;
  loading: boolean;
  submitSurvey: (surveyData: Omit<PatchNotesSurveyData, 'completedAt' | 'version'>) => Promise<void>;
  checkSurveyStatus: () => Promise<boolean>;
}

// Current patch notes version - update this when you want to show survey again
const CURRENT_PATCH_VERSION = '2024-01';

export function usePatchNotesSurvey(): UsePatchNotesSurveyReturn {
  const { user } = useTypedAuth();
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check if user has completed the survey for current version
  const checkSurveyStatus = async (): Promise<boolean> => {
    // Skip Firebase operations in test mode
    if (TEST_MODE_ENABLED) {
      setHasCompletedSurvey(true); // Pretend survey is completed in test mode
      setLoading(false);
      return true;
    }

    if (!user?.uid) {
      setLoading(false);
      return false;
    }

    try {

      const surveyRef = doc(db, 'patchNotesSurveys', user.uid);
      const surveyDoc = await getDoc(surveyRef);


      if (surveyDoc.exists()) {
        const data = surveyDoc.data() as PatchNotesSurveyData;
        // Check if they completed survey for current version
        const completed = data.version === CURRENT_PATCH_VERSION;
        setHasCompletedSurvey(completed);
        setLoading(false);
        return completed;
      } else {
        setHasCompletedSurvey(false);
        setLoading(false);
        return false;
      }
    } catch (error) {
      console.error('[PatchNotesSurvey] Error checking survey status:', error);
      setHasCompletedSurvey(false);
      setLoading(false);
      return false;
    }
  };

  // Submit survey data to Firebase
  const submitSurvey = async (surveyData: Omit<PatchNotesSurveyData, 'completedAt' | 'version'>) => {
    // Skip Firebase operations in test mode
    if (TEST_MODE_ENABLED) {
      setHasCompletedSurvey(true);
      return;
    }

    if (!user?.uid) {
      throw new Error('User must be authenticated to submit survey');
    }

    try {
      const surveyRef = doc(db, 'patchNotesSurveys', user.uid);
      
      const dataToSave: PatchNotesSurveyData = {
        ...surveyData,
        completedAt: serverTimestamp(),
        version: CURRENT_PATCH_VERSION
      };

      await setDoc(surveyRef, dataToSave);
      setHasCompletedSurvey(true);
      
    } catch (error) {
      console.error('Error submitting survey:', error);
      throw error;
    }
  };

  // Check survey status on mount
  useEffect(() => {
    checkSurveyStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  return {
    hasCompletedSurvey,
    loading,
    submitSurvey,
    checkSurveyStatus
  };
}

