'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TEST_MODE_ENABLED, TEST_SCHOOLS, TEST_USER } from '../config/testSchools';

const TestModeContext = createContext({});

export const useTestMode = () => useContext(TestModeContext);

// Storage key for persisting selected school
const SELECTED_SCHOOL_KEY = 'glide_test_selected_school';

export const TestModeProvider = ({ children }) => {
  const [isTestMode] = useState(TEST_MODE_ENABLED);
  const [selectedSchool, setSelectedSchoolState] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load selected school from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && isTestMode) {
      const savedSchoolId = localStorage.getItem(SELECTED_SCHOOL_KEY);
      if (savedSchoolId) {
        const school = TEST_SCHOOLS.find(s => s.id === savedSchoolId);
        if (school) {
          setSelectedSchoolState(school);
        } else {
          // Default to first school if saved one is invalid
          setSelectedSchoolState(TEST_SCHOOLS[0]);
        }
      } else {
        // Default to first school
        setSelectedSchoolState(TEST_SCHOOLS[0]);
      }
    }
    setIsInitialized(true);
  }, [isTestMode]);

  // Switch to a different school
  const selectSchool = useCallback((schoolId) => {
    const school = TEST_SCHOOLS.find(s => s.id === schoolId);
    if (school) {
      setSelectedSchoolState(school);
      if (typeof window !== 'undefined') {
        localStorage.setItem(SELECTED_SCHOOL_KEY, schoolId);
      }
      // Trigger a page reload to reset all data with new school credentials
      window.location.reload();
    }
  }, []);

  // Get the test user with current school's credentials
  const getTestUser = useCallback(() => {
    if (!isTestMode || !selectedSchool) return null;
    return {
      ...TEST_USER,
      // Include school info in user for reference
      testSchool: selectedSchool,
    };
  }, [isTestMode, selectedSchool]);

  // Get current Canvas credentials for API calls
  const getCanvasCredentials = useCallback(() => {
    if (!isTestMode || !selectedSchool) return null;
    return {
      canvasUrl: selectedSchool.canvasUrl,
      apiKey: selectedSchool.apiKey,
    };
  }, [isTestMode, selectedSchool]);

  const contextValue = {
    isTestMode,
    isInitialized,
    selectedSchool,
    schools: TEST_SCHOOLS,
    selectSchool,
    getTestUser,
    getCanvasCredentials,
    testUser: TEST_USER,
  };

  return (
    <TestModeContext.Provider value={contextValue}>
      {children}
    </TestModeContext.Provider>
  );
};

export default TestModeContext;
