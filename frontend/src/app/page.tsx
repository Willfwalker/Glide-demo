'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { referralService } from '@/services/referralService';

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth() as {
    user: { uid: string; email: string; displayName: string } | null;
    loading: boolean;
  };

  useEffect(() => {
    // Check for referral code in URL
    const refCode = searchParams?.get('ref');

    if (refCode && typeof window !== 'undefined') {
      // Track referral click and store in localStorage
      referralService.trackClick(refCode)
        .then(({ sessionId }) => {
          localStorage.setItem('referral_session', JSON.stringify({
            code: refCode,
            sessionId,
            timestamp: Date.now()
          }));
        })
        .catch(err => {
          console.error('Failed to track referral click:', err);
        });
    }

    // Wait for auth to finish loading before redirecting
    if (!loading) {
      // During maintenance, always send to landing page
      const MAINTENANCE_MODE = false; // Set to false when maintenance is complete
      if (MAINTENANCE_MODE) {
        const landingUrl = refCode ? `/landing?ref=${refCode}` : '/landing';
        router.push(landingUrl);
        return;
      }

      // Redirect based on authentication status
      if (user) {
        // User is logged in, redirect to dashboard
        router.push('/dashboard');
      } else {
        // User is not logged in, redirect to landing page
        // Preserve ref parameter in redirect
        const landingUrl = refCode ? `/landing?ref=${refCode}` : '/landing';
        router.push(landingUrl);
      }
    }
  }, [router, user, loading, searchParams]);

  return null;
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
