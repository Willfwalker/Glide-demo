'use client';

import React, { createContext, useContext, useCallback, useReducer } from 'react';

// Loading state types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface LoadingItem {
  id: string;
  state: LoadingState;
  error?: string;
  startTime?: number;
  endTime?: number;
  priority: 'critical' | 'normal' | 'low';
  description?: string;
}

export interface PageLoadingState {
  pageId: string;
  isPageLoading: boolean;
  criticalItemsLoaded: boolean;
  allItemsLoaded: boolean;
  loadingItems: Record<string, LoadingItem>;
  errors: string[];
  startTime?: number;
  endTime?: number;
}

// Action types
type LoadingAction =
  | { type: 'START_PAGE_LOADING'; payload: { pageId: string } }
  | { type: 'END_PAGE_LOADING'; payload: { pageId: string } }
  | { type: 'START_ITEM_LOADING'; payload: { pageId: string; item: Omit<LoadingItem, 'state' | 'startTime'> } }
  | { type: 'END_ITEM_LOADING'; payload: { pageId: string; itemId: string; success: boolean; error?: string } }
  | { type: 'CLEAR_PAGE_ERRORS'; payload: { pageId: string } }
  | { type: 'RESET_PAGE'; payload: { pageId: string } };

// Initial state
const initialState: Record<string, PageLoadingState> = {};

// Reducer
function loadingReducer(state: Record<string, PageLoadingState>, action: LoadingAction): Record<string, PageLoadingState> {
  switch (action.type) {
    case 'START_PAGE_LOADING': {
      const { pageId } = action.payload;
      return {
        ...state,
        [pageId]: {
          pageId,
          isPageLoading: true,
          criticalItemsLoaded: false,
          allItemsLoaded: false,
          loadingItems: {},
          errors: [],
          startTime: Date.now(),
        },
      };
    }

    case 'END_PAGE_LOADING': {
      const { pageId } = action.payload;
      const pageState = state[pageId];
      if (!pageState) return state;

      return {
        ...state,
        [pageId]: {
          ...pageState,
          isPageLoading: false,
          endTime: Date.now(),
        },
      };
    }

    case 'START_ITEM_LOADING': {
      const { pageId, item } = action.payload;
      const pageState = state[pageId] || {
        pageId,
        isPageLoading: true,
        criticalItemsLoaded: false,
        allItemsLoaded: false,
        loadingItems: {},
        errors: [],
        startTime: Date.now(),
      };

      return {
        ...state,
        [pageId]: {
          ...pageState,
          loadingItems: {
            ...pageState.loadingItems,
            [item.id]: {
              ...item,
              state: 'loading',
              startTime: Date.now(),
            },
          },
        },
      };
    }

    case 'END_ITEM_LOADING': {
      const { pageId, itemId, success, error } = action.payload;
      const pageState = state[pageId];
      if (!pageState || !pageState.loadingItems[itemId]) return state;

      const updatedItem: LoadingItem = {
        ...pageState.loadingItems[itemId],
        state: success ? 'success' : 'error',
        error,
        endTime: Date.now(),
      };

      const updatedLoadingItems = {
        ...pageState.loadingItems,
        [itemId]: updatedItem,
      };

      // Check if critical items are loaded
      const criticalItems = Object.values(updatedLoadingItems).filter(item => item.priority === 'critical');
      const criticalItemsLoaded = criticalItems.length > 0 && criticalItems.every(item => item.state === 'success');

      // Check if all items are loaded
      const allItems = Object.values(updatedLoadingItems);
      const allItemsLoaded = allItems.length > 0 && allItems.every(item => item.state === 'success' || item.state === 'error');

      return {
        ...state,
        [pageId]: {
          ...pageState,
          loadingItems: updatedLoadingItems,
          criticalItemsLoaded,
          allItemsLoaded,
          errors: error ? [...pageState.errors, error] : pageState.errors,
        },
      };
    }

    case 'CLEAR_PAGE_ERRORS': {
      const { pageId } = action.payload;
      const pageState = state[pageId];
      if (!pageState) return state;

      return {
        ...state,
        [pageId]: {
          ...pageState,
          errors: [],
        },
      };
    }

    case 'RESET_PAGE': {
      const { pageId } = action.payload;
      const newState = { ...state };
      delete newState[pageId];
      return newState;
    }

    default:
      return state;
  }
}

// Context interface
interface GlobalLoadingContextType {
  pages: Record<string, PageLoadingState>;
  startPageLoading: (pageId: string) => void;
  endPageLoading: (pageId: string) => void;
  startItemLoading: (pageId: string, item: Omit<LoadingItem, 'state' | 'startTime'>) => void;
  endItemLoading: (pageId: string, itemId: string, success: boolean, error?: string) => void;
  clearPageErrors: (pageId: string) => void;
  resetPage: (pageId: string) => void;
  getPageState: (pageId: string) => PageLoadingState | undefined;
  isPageLoading: (pageId: string) => boolean;
  areCriticalItemsLoaded: (pageId: string) => boolean;
  areAllItemsLoaded: (pageId: string) => boolean;
  getLoadingProgress: (pageId: string) => { loaded: number; total: number; percentage: number };
}

// Create context
const GlobalLoadingContext = createContext<GlobalLoadingContextType | undefined>(undefined);

// Provider component
export function GlobalLoadingProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(loadingReducer, initialState);

  const startPageLoading = useCallback((pageId: string) => {
    dispatch({ type: 'START_PAGE_LOADING', payload: { pageId } });
  }, []);

  const endPageLoading = useCallback((pageId: string) => {
    dispatch({ type: 'END_PAGE_LOADING', payload: { pageId } });
  }, []);

  const startItemLoading = useCallback((pageId: string, item: Omit<LoadingItem, 'state' | 'startTime'>) => {
    dispatch({ type: 'START_ITEM_LOADING', payload: { pageId, item } });
  }, []);

  const endItemLoading = useCallback((pageId: string, itemId: string, success: boolean, error?: string) => {
    dispatch({ type: 'END_ITEM_LOADING', payload: { pageId, itemId, success, error } });
  }, []);

  const clearPageErrors = useCallback((pageId: string) => {
    dispatch({ type: 'CLEAR_PAGE_ERRORS', payload: { pageId } });
  }, []);

  const resetPage = useCallback((pageId: string) => {
    dispatch({ type: 'RESET_PAGE', payload: { pageId } });
  }, []);

  const getPageState = useCallback((pageId: string) => {
    return state[pageId];
  }, [state]);

  const isPageLoading = useCallback((pageId: string) => {
    return state[pageId]?.isPageLoading || false;
  }, [state]);

  const areCriticalItemsLoaded = useCallback((pageId: string) => {
    return state[pageId]?.criticalItemsLoaded || false;
  }, [state]);

  const areAllItemsLoaded = useCallback((pageId: string) => {
    return state[pageId]?.allItemsLoaded || false;
  }, [state]);

  const getLoadingProgress = useCallback((pageId: string) => {
    const pageState = state[pageId];
    if (!pageState) return { loaded: 0, total: 0, percentage: 0 };

    const items = Object.values(pageState.loadingItems);
    const total = items.length;
    const loaded = items.filter(item => item.state === 'success' || item.state === 'error').length;
    const percentage = total > 0 ? Math.round((loaded / total) * 100) : 0;

    return { loaded, total, percentage };
  }, [state]);

  const value: GlobalLoadingContextType = {
    pages: state,
    startPageLoading,
    endPageLoading,
    startItemLoading,
    endItemLoading,
    clearPageErrors,
    resetPage,
    getPageState,
    isPageLoading,
    areCriticalItemsLoaded,
    areAllItemsLoaded,
    getLoadingProgress,
  };

  return (
    <GlobalLoadingContext.Provider value={value}>
      {children}
    </GlobalLoadingContext.Provider>
  );
}

// Hook to use the context
export function useGlobalLoading() {
  const context = useContext(GlobalLoadingContext);
  if (context === undefined) {
    throw new Error('useGlobalLoading must be used within a GlobalLoadingProvider');
  }
  return context;
}

// Hook for page-specific loading
export function usePageLoading(pageId: string) {
  const context = useGlobalLoading();
  
  return {
    pageState: context.getPageState(pageId),
    isLoading: context.isPageLoading(pageId),
    criticalItemsLoaded: context.areCriticalItemsLoaded(pageId),
    allItemsLoaded: context.areAllItemsLoaded(pageId),
    progress: context.getLoadingProgress(pageId),
    startPageLoading: () => context.startPageLoading(pageId),
    endPageLoading: () => context.endPageLoading(pageId),
    startItemLoading: (item: Omit<LoadingItem, 'state' | 'startTime'>) => context.startItemLoading(pageId, item),
    endItemLoading: (itemId: string, success: boolean, error?: string) => context.endItemLoading(pageId, itemId, success, error),
    clearErrors: () => context.clearPageErrors(pageId),
    reset: () => context.resetPage(pageId),
  };
}
