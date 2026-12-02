'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { StudyCenterDashboard } from '../../components/StudyCenterDashboard';
import { TrialPromoBanner } from '../../components/TrialPromoBanner';
import { useStudyCenterTracking } from '../../hooks/usePageTracking';
import { useSubscription } from '../../context/SubscriptionContext';

export default function StudyCenterPage() {
  // Track study center page analytics
  useStudyCenterTracking();
  const { subscription } = useSubscription();

  // Show trial banner if user has no active subscription
  const showTrialBanner = !subscription || subscription.status !== 'active' && subscription.status !== 'trialing';

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Study Center" />
      <Breadcrumb />

      {/* Dashboard Content */}
      <div className="p-0 sm:p-8">
        {/* Trial Promotion Banner */}
        {showTrialBanner && (
          <div className="mb-6 px-4 sm:px-0">
            <TrialPromoBanner />
          </div>
        )}

        <StudyCenterDashboard />
      </div>
    </div>
  );
}
