'use client';

import { useState } from 'react';
import { X, Check, Zap } from 'lucide-react';
import { updateSubscriptionPlan } from '../services/api';
import { getSubscriptionPrice, formatPrice, SALE_CONFIG } from '@/lib/pricing';

interface ChangePlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan: 'glide' | 'pro' | 'ultimate';
  currentBillingInterval: 'month' | 'year';
  onPlanChanged: () => Promise<void>;
}

// Plan features and pricing
const PLAN_DATA = {
  glide: {
    name: 'Glide',
    tokens: 20,
    monthly: getSubscriptionPrice('glide', 'monthly'),
    annual: getSubscriptionPrice('glide', 'annual'),
    features: [
      '20 tokens per month',
      'Access to all AI tools',
      'Canvas LMS integration',
      'Document processing'
    ]
  },
  pro: {
    name: 'Pro',
    tokens: 100,
    monthly: getSubscriptionPrice('pro', 'monthly'),
    annual: getSubscriptionPrice('pro', 'annual'),
    features: [
      '100 tokens per month',
      'All Glide features',
      'Priority support',
      'Advanced analytics'
    ],
    popular: true
  },
  ultimate: {
    name: 'Ultimate',
    tokens: 300,
    monthly: getSubscriptionPrice('ultimate', 'monthly'),
    annual: getSubscriptionPrice('ultimate', 'annual'),
    features: [
      '300 tokens per month',
      'All Pro features',
      'Unlimited document storage',
      'Custom integrations'
    ]
  }
};

export function ChangePlanModal({
  open,
  onOpenChange,
  currentPlan,
  currentBillingInterval,
  onPlanChanged
}: ChangePlanModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [selectedBillingInterval, setSelectedBillingInterval] = useState<'month' | 'year'>(currentBillingInterval);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPlan = (plan: string) => {
    // Check if same plan AND billing interval
    if (plan === currentPlan && selectedBillingInterval === currentBillingInterval) {
      return; // Can't switch to same plan and billing interval
    }
    setSelectedPlan(plan);
    setShowConfirmation(true);
    setError(null);
  };

  const handleConfirm = async () => {
    if (!selectedPlan || loading) return;

    try {
      setLoading(true);
      setError(null);

      // Only pass billing interval if it's different from current
      const billingIntervalToSend = selectedBillingInterval !== currentBillingInterval
        ? selectedBillingInterval
        : null;

      const result = await updateSubscriptionPlan(selectedPlan, billingIntervalToSend) as {
        success: boolean;
        requiresCheckout?: boolean;
        url?: string;
        immediate?: boolean;
        tokensAllocated?: number;
        effectiveDate?: string;
        newPlan?: string;
        currentPlan?: string;
      };

      // If user needs to go through checkout (e.g., free membership upgrading)
      if (result.requiresCheckout && result.url) {
        window.location.href = result.url;
        return;
      }

      // Call the callback to refresh subscription and tokens
      await onPlanChanged();

      // Show success message
      const intervalText = selectedBillingInterval === 'year' ? 'Annual' : 'Monthly';
      if (result.immediate) {
        alert(`Successfully upgraded to ${PLAN_DATA[selectedPlan as keyof typeof PLAN_DATA].name} (${intervalText})! You now have ${result.tokensAllocated} tokens.`);
      } else {
        const date = new Date(result.effectiveDate!).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
        alert(`Plan change scheduled! Your plan will change to ${PLAN_DATA[selectedPlan as keyof typeof PLAN_DATA].name} (${intervalText}) on ${date}.`);
      }

      // Close modal
      onOpenChange(false);
      setShowConfirmation(false);
      setSelectedPlan(null);

    } catch (err: any) {
      console.error('Failed to change plan:', err);
      setError(err.message || 'Failed to change plan. Please try again.');
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setShowConfirmation(false);
    setSelectedPlan(null);
    setError(null);
  };

  const isUpgrade = (plan: string) => {
    const hierarchy = { glide: 1, pro: 2, ultimate: 3 };
    const isPlanUpgrade = hierarchy[plan as keyof typeof hierarchy] > hierarchy[currentPlan];
    const isBillingUpgrade = currentBillingInterval === 'month' && selectedBillingInterval === 'year';
    return isPlanUpgrade || isBillingUpgrade;
  };

  const getPriceData = (plan: keyof typeof PLAN_DATA) => {
    return selectedBillingInterval === 'month'
      ? PLAN_DATA[plan].monthly
      : PLAN_DATA[plan].annual;
  };

  const getSavings = () => {
    if (selectedBillingInterval === 'year') {
      return 'Save 17% with annual billing';
    }
    return null;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--card)] rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-[var(--border)]">
        {/* Header */}
        <div className="sticky top-0 bg-[var(--card)] border-b border-[var(--border)] px-6 py-4 flex items-center justify-between rounded-t-xl">
          <h2 className="text-xl font-bold text-[var(--primary-color)]">Change Plan</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {!showConfirmation ? (
          <div className="p-6">
            <p className="text-[var(--secondary-color)] mb-6">
              Select a new plan and billing interval to upgrade or downgrade your subscription.
            </p>

            {/* Billing Interval Toggle */}
            <div className="flex justify-center mb-6">
              <div className="inline-flex rounded-xl border border-[var(--border)] p-1.5 bg-[var(--input-bg)]">
                <button
                  onClick={() => setSelectedBillingInterval('month')}
                  className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    selectedBillingInterval === 'month'
                      ? 'bg-[var(--glide-blue)] text-white shadow-md'
                      : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)]'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setSelectedBillingInterval('year')}
                  className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                    selectedBillingInterval === 'year'
                      ? 'bg-[var(--glide-blue)] text-white shadow-md'
                      : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)]'
                  }`}
                >
                  Annual
                  <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded-md font-semibold">Save 17%</span>
                </button>
              </div>
            </div>

            {/* Savings Message */}
            {selectedBillingInterval === 'year' && (
              <div className="text-center mb-4">
                <p className="text-sm text-green-500 dark:text-green-400 font-medium">
                  💰 {getSavings()}
                </p>
              </div>
            )}

            {/* Plan Cards Grid */}
            <div className="grid md:grid-cols-3 gap-4">
              {Object.entries(PLAN_DATA).map(([planKey, plan]) => {
                const isCurrent = planKey === currentPlan && selectedBillingInterval === currentBillingInterval;
                const priceData = getPriceData(planKey as keyof typeof PLAN_DATA);

                return (
                  <button
                    key={planKey}
                    onClick={() => handleSelectPlan(planKey)}
                    disabled={isCurrent}
                    className={`relative p-6 rounded-xl border-2 text-left transition-all ${
                      isCurrent
                        ? 'border-[var(--glide-blue)] bg-[var(--glide-blue)]/10 cursor-default'
                        : 'border-[var(--border)] hover:border-[var(--glide-blue)] hover:shadow-lg bg-[var(--input-bg)] cursor-pointer'
                    } ${plan.popular && !isCurrent ? 'ring-2 ring-[var(--glide-blue)]/30' : ''}`}
                  >
                    {/* Popular badge */}
                    {plan.popular && !isCurrent && (
                      <div className="absolute top-0 right-0 bg-[var(--glide-blue)] text-white text-xs font-bold px-3 py-1 rounded-bl-xl rounded-tr-xl">
                        Popular
                      </div>
                    )}

                    {/* Current plan badge */}
                    {isCurrent && (
                      <div className="absolute top-4 right-4 bg-[var(--glide-blue)] text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                        Current Plan
                      </div>
                    )}

                    {/* Plan name */}
                    <h3 className="text-xl font-bold text-[var(--primary-color)] mb-2">{plan.name}</h3>

                    {/* Price */}
                    <div className="mb-4">
                      {priceData.onSale ? (
                        <div className="flex items-center gap-2">
                          <span className="text-3xl font-bold text-[var(--primary-color)]">${formatPrice(priceData.salePrice)}</span>
                          <span className="text-lg text-[var(--secondary-color)] line-through">${priceData.basePrice}</span>
                        </div>
                      ) : (
                        <span className="text-3xl font-bold text-[var(--primary-color)]">${priceData.basePrice}</span>
                      )}
                      <span className="text-[var(--secondary-color)]">/{selectedBillingInterval === 'month' ? 'mo' : 'yr'}</span>
                    </div>

                    {/* Token count */}
                    <div className="flex items-center gap-2 mb-4 text-sm text-[var(--secondary-color)]">
                      <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                      <span className="font-medium">{plan.tokens} tokens/month</span>
                    </div>

                    {/* Features */}
                    <ul className="space-y-2">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-[var(--secondary-color)]">
                          <Check className="w-4 h-4 text-green-500 dark:text-green-400 flex-shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Action indicator */}
                    {!isCurrent && (
                      <div className="mt-4 pt-4 border-t border-[var(--border)]">
                        <span className={`text-sm font-medium ${
                          isUpgrade(planKey) ? 'text-green-500 dark:text-green-400' : 'text-[var(--glide-blue)]'
                        }`}>
                          {isUpgrade(planKey) ? 'Upgrade' : 'Downgrade'} →
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Confirmation Dialog */
          <div className="p-6">
            {selectedPlan && (
              <>
                <h3 className="text-lg font-bold text-[var(--primary-color)] mb-4">
                  {isUpgrade(selectedPlan) ? 'Confirm Upgrade' : 'Confirm Downgrade'}
                </h3>

                <div className="bg-[var(--input-bg)] rounded-xl p-4 mb-6 border border-[var(--border)]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[var(--secondary-color)] text-sm">Current Plan:</span>
                    <span className="font-semibold text-[var(--primary-color)]">
                      {PLAN_DATA[currentPlan].name} ({currentBillingInterval === 'month' ? 'Monthly' : 'Annual'})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--secondary-color)] text-sm">New Plan:</span>
                    <span className="font-semibold text-[var(--glide-blue)]">
                      {PLAN_DATA[selectedPlan as keyof typeof PLAN_DATA].name} ({selectedBillingInterval === 'month' ? 'Monthly' : 'Annual'})
                    </span>
                  </div>
                </div>

                {isUpgrade(selectedPlan) ? (
                  <div className="bg-green-50 dark:bg-green-900/15 border border-green-200 dark:border-green-700/50 rounded-xl p-4 mb-6">
                    <h4 className="font-semibold text-green-900 dark:text-green-300 mb-2">Immediate Upgrade</h4>
                    <p className="text-sm text-green-800 dark:text-green-400/90">
                      You will be charged a prorated amount today for the remaining time in your billing cycle.
                      Your token allocation will increase to{' '}
                      <strong>{PLAN_DATA[selectedPlan as keyof typeof PLAN_DATA].tokens} tokens</strong>{' '}
                      immediately.
                      {selectedBillingInterval === 'year' && currentBillingInterval === 'month' && (
                        <> You are also switching to annual billing, which saves you 17%!</>
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="bg-blue-50 dark:bg-blue-900/15 border border-blue-200 dark:border-blue-700/50 rounded-xl p-4 mb-6">
                    <h4 className="font-semibold text-blue-900 dark:text-blue-300 mb-2">Scheduled Downgrade</h4>
                    <p className="text-sm text-blue-800 dark:text-blue-400/90">
                      Your plan will change at the end of your current billing period. You will keep your current{' '}
                      <strong>{PLAN_DATA[currentPlan].tokens} tokens</strong> until then.
                    </p>
                  </div>
                )}

                {error && (
                  <div className="bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-700/50 rounded-xl p-4 mb-6">
                    <p className="text-sm text-red-800 dark:text-red-400">{error}</p>
                  </div>
                )}

                <div className="flex gap-3 justify-end pt-2">
                  <button
                    onClick={handleCancel}
                    disabled={loading}
                    className="px-5 py-2.5 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)] rounded-lg font-medium transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={loading}
                    className="course-action-primary px-6 py-2.5 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Processing...' : 'Confirm'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
