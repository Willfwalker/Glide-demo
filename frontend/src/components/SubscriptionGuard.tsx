'use client';

import { useCallback, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSubscription } from '../context/SubscriptionContext';
import { useAuth } from '../context/AuthContext';

interface SubscriptionGuardProps {
  children: React.ReactNode;
}

// Routes that don't require an active subscription
const publicRoutes = [
  '/',
  '/landing',
  '/login',
  '/register',
  '/terms',
  '/privacy',
  '/cookies',
  '/subscribe',
  '/setup-wizard',
  '/waitlist' // Allow waitlist access for users waiting for their school
];

// Routes that authenticated users can access without a subscription
const noSubscriptionRoutes = [
  '/subscribe',
  '/settings' // Allow settings so they can manage their subscription
];

export function SubscriptionGuard({ children }: SubscriptionGuardProps) {
  const { hasActiveSubscription, loading: subscriptionLoading, subscription } = useSubscription();
  const { user, loading: authLoading, isInitialized } = useAuth() as { user: any; loading: boolean; isInitialized: boolean };
  const router = useRouter();
  const pathname = usePathname();

  // Combined loading state - wait for both auth and subscription to be ready
  const loading = authLoading || !isInitialized || subscriptionLoading;

  const checkTrialAndAccess = useCallback(async () => {
    try {
      // If user has active subscription (includes both paid and active free trials)
      if (hasActiveSubscription) {
        // Check if it's a free trial that might have expired
        if (subscription?.trialType === 'free' && !subscription?.stripeSubscriptionId) {
          // Check trial expiration with backend
          const token = await user.getIdToken();
          const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

          const response = await fetch(`${backendUrl}/api/free-trial/status`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });

          if (response.ok) {
            const data = await response.json();

            // If trial expired, force refresh and redirect to subscribe
            if (data.expired || data.needsSubscription) {
              router.push('/subscribe');
              return;
            }
          }
        }

        // Has active subscription or valid trial - allow access
        return;
      }

      // No active subscription - check if on allowed route
      const isAllowedRoute = noSubscriptionRoutes.some(route => pathname.startsWith(route));

      if (!isAllowedRoute) {
        router.push('/subscribe');
        return;
      }
    } catch (error) {
      console.error('Error checking trial status:', error);
    }
  }, [hasActiveSubscription, pathname, router, subscription?.stripeSubscriptionId, subscription?.trialType, user]);

  useEffect(() => {
    // Skip check for public routes
    if (publicRoutes.includes(pathname)) {
      return;
    }

    // Only enforce subscription check after both auth and subscription loading is complete
    if (!loading && user) {
      checkTrialAndAccess();
    }
  }, [checkTrialAndAccess, loading, pathname, user]);

  // For public routes, always render children
  if (publicRoutes.includes(pathname)) {
    return <>{children}</>;
  }

  // Show loading state while checking subscription
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)] flex items-center justify-center">
        <div className="text-center">
          <div className="mb-4">
            <div className="text-4xl font-bold text-[var(--glide-blue)]">
              Glide
            </div>
          </div>
          <div className="flex justify-center space-x-1 mt-4">
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  // If no active subscription and not on an allowed route, don't render children
  // (the useEffect will handle the redirect)
  const isAllowedRoute = noSubscriptionRoutes.some(route => pathname.startsWith(route));
  if (!hasActiveSubscription && !isAllowedRoute) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)] flex items-center justify-center">
        <div className="text-center">
          <div className="mb-4">
            <div className="text-4xl font-bold text-[var(--glide-blue)]">
              Glide
            </div>
          </div>
          <div className="flex justify-center space-x-1 mt-4">
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
