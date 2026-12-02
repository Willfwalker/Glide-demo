'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { db } from '../config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

interface Subscription {
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | null;
  plan: 'glide' | 'pro' | 'ultimate' | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  trialEnd: Date | null;
  stripePriceId?: string | null;
  scheduledChange?: {
    newPlan: 'glide' | 'pro' | 'ultimate';
    effectiveDate: Date;
    scheduleId: string;
  } | null;
}

interface SubscriptionContextType {
  subscription: Subscription | null;
  loading: boolean;
  error: string | null;
  hasActiveSubscription: boolean;
  isTrialing: boolean;
  daysUntilTrialEnd: number | null;
  refreshSubscription: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  subscription: null,
  loading: true,
  error: null,
  hasActiveSubscription: false,
  isTrialing: false,
  daysUntilTrialEnd: null,
  refreshSubscription: async () => {},
});

export const useSubscription = () => useContext(SubscriptionContext);

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider = ({ children }: SubscriptionProviderProps) => {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Real-time subscription listener
  useEffect(() => {
    if (!user?.uid) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    // Reset loading to true when user becomes available to prevent race conditions
    setLoading(true);
    const userRef = doc(db, 'users', user.uid);

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setSubscription(null);
          setLoading(false);
          return;
        }

        const userData = snapshot.data();
        const subscriptionData = userData?.subscription;

        if (subscriptionData) {
          setSubscription({
            status: subscriptionData.status || null,
            plan: subscriptionData.plan || null,
            stripeSubscriptionId: subscriptionData.stripeSubscriptionId || null,
            currentPeriodEnd: subscriptionData.currentPeriodEnd?.toDate() || null,
            cancelAtPeriodEnd: subscriptionData.cancelAtPeriodEnd || false,
            trialEnd: subscriptionData.trialEnd?.toDate() || null,
            stripePriceId: subscriptionData.stripePriceId || null,
            scheduledChange: subscriptionData.scheduledChange ? {
              newPlan: subscriptionData.scheduledChange.newPlan,
              effectiveDate: subscriptionData.scheduledChange.effectiveDate?.toDate() || new Date(),
              scheduleId: subscriptionData.scheduledChange.scheduleId
            } : null,
          });
        } else {
          setSubscription(null);
        }

        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Error listening to subscription:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Refresh subscription from backend
  const refreshSubscription = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const token = await user.getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await fetch(`${backendUrl}/api/stripe/subscription`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch subscription');
      }

      const data = await response.json();

      if (data.subscription) {
        setSubscription({
          status: data.subscription.status || null,
          plan: data.subscription.plan || null,
          stripeSubscriptionId: data.subscription.stripeSubscriptionId || null,
          currentPeriodEnd: data.subscription.currentPeriodEnd ? new Date(data.subscription.currentPeriodEnd) : null,
          cancelAtPeriodEnd: data.subscription.cancelAtPeriodEnd || false,
          trialEnd: data.subscription.trialEnd ? new Date(data.subscription.trialEnd) : null,
        });
      }

      setError(null);
    } catch (err: any) {
      console.error('Error refreshing subscription:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Computed properties
  const hasActiveSubscription = subscription?.status === 'active' || subscription?.status === 'trialing';
  const isTrialing = subscription?.status === 'trialing';

  const daysUntilTrialEnd = subscription?.trialEnd
    ? Math.ceil((subscription.trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const value: SubscriptionContextType = {
    subscription,
    loading,
    error,
    hasActiveSubscription,
    isTrialing,
    daysUntilTrialEnd,
    refreshSubscription,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};
