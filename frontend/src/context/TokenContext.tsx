'use client';

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { db, auth } from '../config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

interface TokenBalance {
  monthlyBalance: number;
  addonBalance: number;
  totalUsed: number;
  lastRefill: Date | null;
  currentPeriodUsed: number;
}

interface TokenContextType {
  balance: TokenBalance | null;
  loading: boolean;
  error: string | null;
  totalAvailable: number;
  refreshBalance: () => Promise<void>;
  checkSufficient: (cost: number) => boolean;
  showOutOfTokensModal: boolean;
  setShowOutOfTokensModal: (show: boolean) => void;
}

const TokenContext = createContext<TokenContextType>({
  balance: null,
  loading: true,
  error: null,
  totalAvailable: 0,
  refreshBalance: async () => {},
  checkSufficient: () => false,
  showOutOfTokensModal: false,
  setShowOutOfTokensModal: () => {},
});

export const useTokens = () => useContext(TokenContext);

interface TokenProviderProps {
  children: ReactNode;
}

export const TokenProvider = ({ children }: TokenProviderProps) => {
  const { user } = useAuth();
  const [balance, setBalance] = useState<TokenBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOutOfTokensModal, setShowOutOfTokensModal] = useState(false);

  // Real-time token balance listener
  useEffect(() => {
    if (!user?.uid) {
      setBalance(null);
      setLoading(false);
      return;
    }

    const userRef = doc(db, 'users', user.uid);

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setBalance(null);
          setLoading(false);
          return;
        }

        const userData = snapshot.data();
        const tokensData = userData?.tokens;

        if (tokensData) {
          setBalance({
            monthlyBalance: tokensData.monthlyBalance || 0,
            addonBalance: tokensData.addonBalance || 0,
            totalUsed: tokensData.totalUsed || 0,
            lastRefill: tokensData.lastRefill?.toDate() || null,
            currentPeriodUsed: tokensData.currentPeriodUsed || 0,
          });
        } else {
          setBalance({
            monthlyBalance: 0,
            addonBalance: 0,
            totalUsed: 0,
            lastRefill: null,
            currentPeriodUsed: 0,
          });
        }

        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Error listening to token balance:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Refresh token balance from backend
  const refreshBalance = useCallback(async () => {
    if (!user || !auth.currentUser) return;

    try {
      setLoading(true);
      const token = await auth.currentUser.getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await fetch(`${backendUrl}/api/tokens/balance`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch token balance');
      }

      const data = await response.json();

      if (data.balance) {
        setBalance({
          monthlyBalance: data.balance.monthlyBalance || 0,
          addonBalance: data.balance.addonBalance || 0,
          totalUsed: data.balance.totalUsed || 0,
          lastRefill: data.balance.lastRefill ? new Date(data.balance.lastRefill) : null,
          currentPeriodUsed: data.balance.currentPeriodUsed || 0,
        });
      }

      setError(null);
    } catch (err: any) {
      console.error('Error refreshing token balance:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Check if user has sufficient tokens
  const checkSufficient = useCallback((cost: number): boolean => {
    if (!balance) return false;
    const total = balance.monthlyBalance + balance.addonBalance;
    return total >= cost;
  }, [balance]);

  // Listen for insufficient tokens errors globally
  useEffect(() => {
    const handleInsufficientTokens = () => {
      setShowOutOfTokensModal(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('insufficient-tokens' as any, handleInsufficientTokens);
      return () => {
        window.removeEventListener('insufficient-tokens' as any, handleInsufficientTokens);
      };
    }
  }, []);

  // Computed property
  const totalAvailable = balance
    ? balance.monthlyBalance + balance.addonBalance
    : 0;

  const value: TokenContextType = {
    balance,
    loading,
    error,
    totalAvailable,
    refreshBalance,
    checkSufficient,
    showOutOfTokensModal,
    setShowOutOfTokensModal,
  };

  return (
    <TokenContext.Provider value={value}>
      {children}
    </TokenContext.Provider>
  );
};
