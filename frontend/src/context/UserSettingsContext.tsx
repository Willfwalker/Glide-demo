'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getUserSettings, updateUserSettings, resetUserSettings } from '@/services/api';
import { useTypedAuth } from '@/hooks/useTypedAuth';

export interface UserProfile {
  displayName?: string;
  email?: string;
  phoneNumber?: string;
  canvasApiKey?: string;
  googleParentFolder?: string;
  emailAddress?: string;
  institutionName?: string;
}

export interface EmailPreferences {
  assignmentReminders: boolean;
  gradeNotifications: boolean;
}



export interface DisplaySettings {
  language: 'en-US' | 'es' | 'fr';
  timezone: 'ET' | 'CT' | 'MT' | 'PT' | 'auto';
  theme: 'light' | 'dark';
  showScrollbar: boolean;
}

export interface PrivacySettings {
  allowAnalytics: boolean;
  shareUsageData: boolean;
}

export interface AcademicSettings {
  gpaCalculation: '4.0-standard' | '4.0-weighted' | '100-point';
  gradeDisplayFormat: 'letter' | 'percentage' | 'points';
  assignmentPreferences: {
    showCompleted: boolean;
    groupByCourse: boolean;
    highlightOverdue: boolean;
  };
}

export interface UserSettings {
  profile: UserProfile;
  emailPreferences: EmailPreferences;
  display: DisplaySettings;
  privacy: PrivacySettings;
  academic: AcademicSettings;
  createdAt?: Date;
  updatedAt?: Date;
}

interface UpdateUserSettingsResponse {
  success: boolean;
  settings?: UserSettings;
}

// Default settings
const DEFAULT_SETTINGS: UserSettings = {
  profile: {
    displayName: '',
    email: '',
    phoneNumber: '',
    canvasApiKey: '',
    googleParentFolder: '',
    emailAddress: '',
    institutionName: ''
  },
  emailPreferences: {
    assignmentReminders: true,
    gradeNotifications: true
  },
  display: {
    language: 'en-US',
    timezone: 'auto',
    theme: 'light',
    showScrollbar: false
  },
  privacy: {
    allowAnalytics: false,
    shareUsageData: false
  },
  academic: {
    gpaCalculation: '4.0-standard',
    gradeDisplayFormat: 'letter',
    assignmentPreferences: {
      showCompleted: true,
      groupByCourse: true,
      highlightOverdue: true
    }
  }
};

const getCachedSettings = (): UserSettings | null => {
  if (typeof window === 'undefined') return null;
  const cached = localStorage.getItem('userSettings');
  if (!cached) return null;
  try {
    const parsed = JSON.parse(cached) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      profile: { ...DEFAULT_SETTINGS.profile, ...(parsed.profile || {}) },
      emailPreferences: { ...DEFAULT_SETTINGS.emailPreferences, ...(parsed.emailPreferences || {}) },
      display: {
        ...DEFAULT_SETTINGS.display,
        ...(parsed.display || {}),
        showScrollbar: parsed.display?.showScrollbar ?? false
      },
      privacy: { ...DEFAULT_SETTINGS.privacy, ...(parsed.privacy || {}) },
      academic: {
        ...DEFAULT_SETTINGS.academic,
        ...(parsed.academic || {}),
        assignmentPreferences: {
          ...DEFAULT_SETTINGS.academic.assignmentPreferences,
          ...(parsed.academic?.assignmentPreferences || {})
        }
      }
    };
  } catch (err) {
    console.warn('Failed to parse cached user settings:', err);
    return null;
  }
};

interface UserSettingsContextType {
  settings: UserSettings;
  loading: boolean;
  error: string | null;
  loadSettings: () => Promise<void>;
  saveSettings: (newSettings: UserSettings) => Promise<UpdateUserSettingsResponse>;
  resetSettings: () => Promise<UserSettings>;
  updateProfile: (profile: Partial<UserProfile>) => void;
  updateEmailPreferences: (preferences: Partial<EmailPreferences>) => void;

  updateDisplay: (display: Partial<DisplaySettings>) => void;
  updatePrivacy: (privacy: Partial<PrivacySettings>) => void;
  updateAcademic: (academic: Partial<AcademicSettings>) => void;
}

const UserSettingsContext = createContext<UserSettingsContextType | undefined>(undefined);

interface UserSettingsProviderProps {
  children: ReactNode;
}

export function UserSettingsProvider({ children }: UserSettingsProviderProps) {
  const [settings, setSettings] = useState<UserSettings>(() => getCachedSettings() ?? DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useTypedAuth();

  // Load settings from the server
  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getUserSettings() as UserSettings;

      if (data) {
        // Ensure backward compatibility - add showScrollbar if it doesn't exist
        const migratedSettings = {
          ...data,
          display: {
            ...data.display,
            showScrollbar: data.display.showScrollbar ?? false
          }
        };
        setSettings(migratedSettings);
        // Cache to localStorage to prevent dark mode flash on reload
        localStorage.setItem('userSettings', JSON.stringify(migratedSettings));
      } else {
        setSettings(DEFAULT_SETTINGS);
        localStorage.setItem('userSettings', JSON.stringify(DEFAULT_SETTINGS));
      }
    } catch (err) {
      console.error('Failed to load user settings:', err);
      setError('Failed to load user settings');
      setSettings(DEFAULT_SETTINGS);
    } finally {
      setLoading(false);
    }
  }, []);

  // Save settings to the server
  const saveSettings = useCallback(async (newSettings: UserSettings) => {
    try {
      setError(null);
      // Optimistic update
      setSettings(newSettings);
      localStorage.setItem('userSettings', JSON.stringify(newSettings));

      const response = await updateUserSettings(newSettings) as UpdateUserSettingsResponse;

      // Update with server response if it contains settings
      if (response.settings) {
        setSettings(response.settings);
        // Cache to localStorage to prevent dark mode flash on reload
        localStorage.setItem('userSettings', JSON.stringify(response.settings));
      } else {
        // Cache the optimistic update
        localStorage.setItem('userSettings', JSON.stringify(newSettings));
      }

      return response;
    } catch (err) {
      console.error('Failed to save user settings:', err);
      setError('Failed to save user settings');
      // Revert optimistic update
      await loadSettings();
      throw err;
    }
  }, [loadSettings]);

  // Reset settings to default
  const resetSettings = useCallback(async () => {
    try {
      setError(null);
      await resetUserSettings();
      setSettings(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    } catch (err) {
      console.error('Failed to reset user settings:', err);
      setError('Failed to reset user settings');
      throw err;
    }
  }, []);

  // Update specific sections
  const updateProfile = useCallback((profile: Partial<UserProfile>) => {
    setSettings(prev => ({
      ...prev,
      profile: { ...prev.profile, ...profile }
    }));
  }, []);

  const updateEmailPreferences = useCallback((preferences: Partial<EmailPreferences>) => {
    setSettings(prev => ({
      ...prev,
      emailPreferences: { ...prev.emailPreferences, ...preferences }
    }));
  }, []);



  const updateDisplay = useCallback((display: Partial<DisplaySettings>) => {
    setSettings(prev => ({
      ...prev,
      display: { ...prev.display, ...display }
    }));
  }, []);

  const updatePrivacy = useCallback((privacy: Partial<PrivacySettings>) => {
    setSettings(prev => ({
      ...prev,
      privacy: { ...prev.privacy, ...privacy }
    }));
  }, []);

  const updateAcademic = useCallback((academic: Partial<AcademicSettings>) => {
    setSettings(prev => ({
      ...prev,
      academic: { ...prev.academic, ...academic }
    }));
  }, []);

  // Apply theme to document
  useEffect(() => {
    if (settings.display.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.display.theme]);

  // Load settings when user is authenticated
  useEffect(() => {
    if (user) {
      loadSettings();
    } else {
      // Reset to default settings when user is not authenticated
      setSettings(DEFAULT_SETTINGS);
      setLoading(false);
      setError(null);
    }
  }, [user, loadSettings]);

  const value: UserSettingsContextType = {
    settings,
    loading,
    error,
    loadSettings,
    saveSettings,
    resetSettings,
    updateProfile,
    updateEmailPreferences,

    updateDisplay,
    updatePrivacy,
    updateAcademic
  };

  return (
    <UserSettingsContext.Provider value={value}>
      {children}
    </UserSettingsContext.Provider>
  );
}

export function useUserSettings(): UserSettingsContextType {
  const context = useContext(UserSettingsContext);
  if (context === undefined) {
    throw new Error('useUserSettings must be used within a UserSettingsProvider');
  }
  return context;
}
