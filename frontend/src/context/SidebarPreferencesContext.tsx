'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getSidebarPreferences, updateSidebarPreferences, resetSidebarPreferences } from '@/services/api';
import { useTypedAuth } from '@/hooks/useTypedAuth';

export interface SidebarItem {
  id: string;
  href: string;
  label: string;
  icon: string;
}

export interface SidebarPreferences {
  mainItems: SidebarItem[];
  moreItems: SidebarItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

interface UpdateSidebarPreferencesResponse {
  success: boolean;
  preferences?: SidebarPreferences;
}

// Default preferences matching the original hook
const DEFAULT_PREFERENCES: SidebarPreferences = {
  mainItems: [
    { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
    { id: 'study-center', href: '/study-center', label: 'Study Center', icon: 'GraduationCap' },
    { id: 'calendar', href: '/calendar', label: 'Calendar', icon: 'Calendar' },
    { id: 'todo', href: '/todo', label: 'Planning', icon: 'CheckCircle' },
  ],
  moreItems: [
    { id: 'courses', href: '/courses', label: 'Courses', icon: 'BookOpen' },
    { id: 'assignments', href: '/assignments', label: 'Assignments', icon: 'Briefcase' },
    { id: 'announcements', href: '/announcements', label: 'Announcements', icon: 'MessageSquare' },
  ]
};

interface SidebarPreferencesContextType {
  preferences: SidebarPreferences;
  loading: boolean;
  error: string | null;
  loadPreferences: () => Promise<void>;
  savePreferences: (newPreferences: SidebarPreferences) => Promise<UpdateSidebarPreferencesResponse>;
  resetPreferences: () => Promise<SidebarPreferences>;
  moveToMore: (itemId: string) => void;
  moveToMain: (itemId: string, position?: number) => void;
  reorderItems: (section: 'main' | 'more', fromIndex: number, toIndex: number) => void;
}

const SidebarPreferencesContext = createContext<SidebarPreferencesContextType | undefined>(undefined);

interface SidebarPreferencesProviderProps {
  children: ReactNode;
}

export function SidebarPreferencesProvider({ children }: SidebarPreferencesProviderProps) {
  const [preferences, setPreferences] = useState<SidebarPreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useTypedAuth();

  // Load preferences from the server
  const loadPreferences = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getSidebarPreferences() as SidebarPreferences;

      if (data && data.mainItems && data.moreItems) {
        setPreferences(data);
      } else {
        setPreferences(DEFAULT_PREFERENCES);
      }
    } catch (err) {
      console.error('Failed to load sidebar preferences:', err);
      setError('Failed to load sidebar preferences');
      setPreferences(DEFAULT_PREFERENCES);
    } finally {
      setLoading(false);
    }
  }, []);

  // Save preferences to the server
  const savePreferences = useCallback(async (newPreferences: SidebarPreferences) => {
    try {
      setError(null);
      // Optimistic update
      setPreferences(newPreferences);

      const response = await updateSidebarPreferences(newPreferences) as UpdateSidebarPreferencesResponse;

      // Update with server response if it contains preferences
      if (response.preferences) {
        setPreferences(response.preferences);
      }

      return response;
    } catch (err) {
      console.error('Failed to save sidebar preferences:', err);
      setError('Failed to save sidebar preferences');
      // Revert optimistic update
      await loadPreferences();
      throw err;
    }
  }, [loadPreferences]);

  // Reset preferences to default
  const resetPreferences = useCallback(async () => {
    try {
      setError(null);
      await resetSidebarPreferences();
      setPreferences(DEFAULT_PREFERENCES);
      return DEFAULT_PREFERENCES;
    } catch (err) {
      console.error('Failed to reset sidebar preferences:', err);
      setError('Failed to reset sidebar preferences');
      throw err;
    }
  }, []);

  // Move item from main to more folder
  const moveToMore = useCallback((itemId: string) => {
    setPreferences(prev => {
      const itemToMove = prev.mainItems.find(item => item.id === itemId);
      if (!itemToMove) return prev;

      return {
        ...prev,
        mainItems: prev.mainItems.filter(item => item.id !== itemId),
        moreItems: [...prev.moreItems, itemToMove]
      };
    });
  }, []);

  // Move item from more folder to main
  const moveToMain = useCallback((itemId: string, position?: number) => {
    setPreferences(prev => {
      const itemToMove = prev.moreItems.find(item => item.id === itemId);
      if (!itemToMove) return prev;

      const newMainItems = prev.mainItems.filter(item => item.id !== itemId);
      
      // Insert at specific position or at the end
      if (position !== undefined && position >= 0 && position <= newMainItems.length) {
        newMainItems.splice(position, 0, itemToMove);
      } else {
        newMainItems.push(itemToMove);
      }

      return {
        ...prev,
        mainItems: newMainItems,
        moreItems: prev.moreItems.filter(item => item.id !== itemId)
      };
    });
  }, []);

  // Reorder items within main or more sections
  const reorderItems = useCallback((section: 'main' | 'more', fromIndex: number, toIndex: number) => {
    setPreferences(prev => {
      const items = section === 'main' ? [...prev.mainItems] : [...prev.moreItems];
      const [movedItem] = items.splice(fromIndex, 1);
      items.splice(toIndex, 0, movedItem);

      return {
        ...prev,
        [section === 'main' ? 'mainItems' : 'moreItems']: items
      };
    });
  }, []);

  // Load preferences when user is authenticated
  useEffect(() => {
    if (user) {
      loadPreferences();
    } else {
      // Reset to default preferences when user is not authenticated
      setPreferences(DEFAULT_PREFERENCES);
      setLoading(false);
      setError(null);
    }
  }, [user, loadPreferences]);

  const value: SidebarPreferencesContextType = {
    preferences,
    loading,
    error,
    loadPreferences,
    savePreferences,
    resetPreferences,
    moveToMore,
    moveToMain,
    reorderItems
  };

  return (
    <SidebarPreferencesContext.Provider value={value}>
      {children}
    </SidebarPreferencesContext.Provider>
  );
}

export function useSidebarPreferences(): SidebarPreferencesContextType {
  const context = useContext(SidebarPreferencesContext);
  if (context === undefined) {
    throw new Error('useSidebarPreferences must be used within a SidebarPreferencesProvider');
  }
  return context;
}
