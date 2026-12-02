'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getStudyCenterFavorites, updateStudyCenterFavorites, addToStudyCenterFavorites, removeFromStudyCenterFavorites } from '@/services/api';
import { useTypedAuth } from '@/hooks/useTypedAuth';

export interface StudyCenterFavorites {
  favoriteToolIds: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

interface UpdateStudyCenterFavoritesResponse {
  success: boolean;
  favorites?: StudyCenterFavorites;
}

interface StudyCenterFavoritesContextType {
  favorites: StudyCenterFavorites;
  loading: boolean;
  error: string | null;
  loadFavorites: () => Promise<void>;
  saveFavorites: (favoriteToolIds: string[]) => Promise<UpdateStudyCenterFavoritesResponse>;
  addToFavorites: (toolId: string) => Promise<UpdateStudyCenterFavoritesResponse>;
  removeFromFavorites: (toolId: string) => Promise<UpdateStudyCenterFavoritesResponse>;
  toggleFavorite: (toolId: string) => Promise<UpdateStudyCenterFavoritesResponse>;
  isFavorite: (toolId: string) => boolean;
}

const StudyCenterFavoritesContext = createContext<StudyCenterFavoritesContextType | undefined>(undefined);

interface StudyCenterFavoritesProviderProps {
  children: ReactNode;
}

// Default empty favorites
const DEFAULT_FAVORITES: StudyCenterFavorites = {
  favoriteToolIds: []
};

export function StudyCenterFavoritesProvider({ children }: StudyCenterFavoritesProviderProps) {
  const [favorites, setFavorites] = useState<StudyCenterFavorites>(DEFAULT_FAVORITES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useTypedAuth();

  // Load favorites from the server
  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites(DEFAULT_FAVORITES);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await getStudyCenterFavorites() as StudyCenterFavorites;

      if (data && Array.isArray(data.favoriteToolIds)) {
        setFavorites(data);
      } else {
        setFavorites(DEFAULT_FAVORITES);
      }
    } catch (err) {
      console.error('Failed to load study center favorites:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load study center favorites';
      setError(errorMessage);
      setFavorites(DEFAULT_FAVORITES);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Save favorites to the server
  const saveFavorites = useCallback(async (favoriteToolIds: string[]) => {
    try {
      setError(null);
      // Optimistic update
      setFavorites(prev => ({ ...prev, favoriteToolIds }));

      const response = await updateStudyCenterFavorites(favoriteToolIds) as UpdateStudyCenterFavoritesResponse;

      // Update with server response if it contains favorites
      if (response.favorites) {
        setFavorites(response.favorites);
      }

      return response;
    } catch (err) {
      console.error('Failed to save study center favorites:', err);
      setError('Failed to save study center favorites');
      // Revert optimistic update
      await loadFavorites();
      throw err;
    }
  }, [loadFavorites]);

  // Add a tool to favorites
  const addToFavorites = useCallback(async (toolId: string) => {
    try {
      setError(null);
      // Optimistic update
      setFavorites(prev => ({
        ...prev,
        favoriteToolIds: prev.favoriteToolIds.includes(toolId) 
          ? prev.favoriteToolIds 
          : [...prev.favoriteToolIds, toolId]
      }));

      const response = await addToStudyCenterFavorites(toolId) as UpdateStudyCenterFavoritesResponse;

      // Update with server response if it contains favorites
      if (response.favorites) {
        setFavorites(response.favorites);
      }

      return response;
    } catch (err) {
      console.error('Failed to add to study center favorites:', err);
      setError('Failed to add to study center favorites');
      // Revert optimistic update
      await loadFavorites();
      throw err;
    }
  }, [loadFavorites]);

  // Remove a tool from favorites
  const removeFromFavorites = useCallback(async (toolId: string) => {
    try {
      setError(null);
      // Optimistic update
      setFavorites(prev => ({
        ...prev,
        favoriteToolIds: prev.favoriteToolIds.filter(id => id !== toolId)
      }));

      const response = await removeFromStudyCenterFavorites(toolId) as UpdateStudyCenterFavoritesResponse;

      // Update with server response if it contains favorites
      if (response.favorites) {
        setFavorites(response.favorites);
      }

      return response;
    } catch (err) {
      console.error('Failed to remove from study center favorites:', err);
      setError('Failed to remove from study center favorites');
      // Revert optimistic update
      await loadFavorites();
      throw err;
    }
  }, [loadFavorites]);

  // Toggle favorite status of a tool
  const toggleFavorite = useCallback(async (toolId: string) => {
    const isFav = favorites.favoriteToolIds.includes(toolId);
    if (isFav) {
      return await removeFromFavorites(toolId);
    } else {
      return await addToFavorites(toolId);
    }
  }, [favorites.favoriteToolIds, addToFavorites, removeFromFavorites]);

  // Check if a tool is favorited
  const isFavorite = useCallback((toolId: string) => {
    return favorites.favoriteToolIds.includes(toolId);
  }, [favorites.favoriteToolIds]);

  // Load favorites when user is authenticated
  useEffect(() => {
    if (user) {
      loadFavorites();
    } else {
      // Reset to default favorites when user is not authenticated
      setFavorites(DEFAULT_FAVORITES);
      setLoading(false);
      setError(null);
    }
  }, [user, loadFavorites]);

  const value: StudyCenterFavoritesContextType = {
    favorites,
    loading,
    error,
    loadFavorites,
    saveFavorites,
    addToFavorites,
    removeFromFavorites,
    toggleFavorite,
    isFavorite
  };

  return (
    <StudyCenterFavoritesContext.Provider value={value}>
      {children}
    </StudyCenterFavoritesContext.Provider>
  );
}

export function useStudyCenterFavorites(): StudyCenterFavoritesContextType {
  const context = useContext(StudyCenterFavoritesContext);
  if (context === undefined) {
    throw new Error('useStudyCenterFavorites must be used within a StudyCenterFavoritesProvider');
  }
  return context;
}
