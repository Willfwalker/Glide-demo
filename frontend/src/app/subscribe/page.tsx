'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useTokens } from '@/context/TokenContext';
import { createSubscriptionCheckout, createCustomerPortal, cancelSubscription, purchaseTokens } from '@/services/api';
import { AlertCircle } from 'lucide-react';
import { getSubscriptionPrice, getTokenPackPrice, formatPrice } from '@/lib/pricing';

export default function SubscribePage() {
  const router = useRouter();
  const { user } = useAuth() as { user: any };
  const { subscription, loading: subscriptionLoading, hasActiveSubscription } = useSubscription();
  const { balance, totalAvailable, loading: tokensLoading } = useTokens();
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [purchasingTokens, setPurchasingTokens] = useState(false);
  const [showPlanInfo, setShowPlanInfo] = useState(false);

  const PLAN_FEATURES = {
    glide: {
      tokens: 20,
      ...getSubscriptionPrice('glide', 'monthly'),
      name: 'Glide',
      description: 'Perfect for light usage',
      features: [
        'All core features included',
        'AI-powered study tools',
        'Flashcards & quizzes',
        'Study guides & summaries',
        'Document analysis',
        '20 AI tokens per month'
      ]
    },
    pro: {
      tokens: 100,
      ...getSubscriptionPrice('pro', 'monthly'),
      name: 'Pro',
      description: 'Most popular for students',
      features: [
        'Everything in Glide, plus:',
        '100 AI tokens per month',
        'Priority processing',
        'Advanced analytics',
        'Bulk document uploads',
        'Extended chat history'
      ]
    },
    ultimate: {
      tokens: 300,
      ...getSubscriptionPrice('ultimate', 'monthly'),
      name: 'Ultimate',
      description: 'Maximum productivity',
      features: [
        'Everything in Pro, plus:',
        '300 AI tokens per month',
        'Fastest processing',
        'Unlimited document storage',
        'Custom AI preferences',
        'Premium support'
      ]
    },
  };

  const TOKEN_PACKS = [
    { id: 'starter', name: 'Starter', tokens: 25, ...getTokenPackPrice('starter') },
    { id: 'standard', name: 'Standard', tokens: 50, ...getTokenPackPrice('standard') },
    { id: 'power', name: 'Power', tokens: 100, ...getTokenPackPrice('power') },
    { id: 'mega', name: 'Mega', tokens: 250, ...getTokenPackPrice('mega') },
  ];

  const handleUpgradePlan = async (plan: string) => {
    if (!user) return;

    try {
      setIsUpgrading(true);
      const result = await createSubscriptionCheckout(plan);
      if (result.url) {
        window.location.href = result.url;
      }
    } catch (error) {
      console.error('Error upgrading plan:', error);
      alert('Failed to start checkout. Please try again.');
    } finally {
      setIsUpgrading(false);
    }
  };

  const handlePurchaseTokens = async (packId: string) => {
    if (!user) return;

    try {
      setPurchasingTokens(true);
      const result = await purchaseTokens(packId);
      if (result.url) {
        window.location.href = result.url;
      }
    } catch (error) {
      console.error('Error purchasing tokens:', error);
      alert('Failed to start checkout. Please try again.');
    } finally {
      setPurchasingTokens(false);
    }
  };

  const handleManageSubscription = async () => {
    if (!user) return;

    try {
      const result = await createCustomerPortal();
      if (result.url) {
        window.location.href = result.url;
      }
    } catch (error) {
      console.error('Error opening customer portal:', error);
      alert('Failed to open customer portal. Please try again.');
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your subscription? You will continue to have access until the end of your billing period.')) {
      return;
    }

    try {
      setIsCanceling(true);
      await cancelSubscription();
      alert('Your subscription has been cancelled. You will continue to have access until the end of your billing period.');
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      alert('Failed to cancel subscription. Please try again.');
    } finally {
      setIsCanceling(false);
    }
  };

  const currentPlan = subscription?.plan;
  const isActive = hasActiveSubscription;

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-6xl sm:text-7xl font-bold text-[var(--glide-blue)] mb-6">
            Glide
          </h1>
          <h2 className="text-3xl sm:text-4xl font-semibold text-gray-900 mb-4">
            {isActive ? 'Manage Your Subscription' : 'Subscribe to Continue'}
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            {isActive
              ? 'View your current plan and manage your subscription'
              : 'Choose a plan to unlock all of Glide\'s powerful AI-powered study tools and features'
            }
          </p>
        </div>

        <div className="space-y-8">
          {/* Current Plan Hero Card */}
          {subscriptionLoading ? (
            <div className="animate-pulse h-32 bg-gray-100 rounded-2xl"></div>
          ) : isActive && currentPlan ? (
            <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-gray-500">Current Plan</span>
                    {subscription.status === 'trialing' && (
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">Trial</span>
                    )}
                  </div>
                  <h3 className="text-3xl font-semibold text-gray-900 capitalize mb-1">{currentPlan}</h3>
                  <p className="text-sm text-gray-600">
                    {PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.tokens} tokens per month
                  </p>
                </div>
                <div className="text-right">
                  {PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.onSale ? (
                    <>
                      <div className="flex items-center justify-end gap-2">
                        <div className="text-3xl font-semibold text-gray-900">
                          ${formatPrice(PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.salePrice)}
                        </div>
                        <div className="text-lg text-gray-500 line-through">
                          ${PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.basePrice}
                        </div>
                      </div>
                      <div className="text-sm text-gray-500">per month</div>
                    </>
                  ) : (
                    <>
                      <div className="text-3xl font-semibold text-gray-900">
                        ${PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.basePrice}
                      </div>
                      <div className="text-sm text-gray-500">per month</div>
                    </>
                  )}
                </div>
              </div>
              {subscription.currentPeriodEnd && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-500">
                    {subscription.cancelAtPeriodEnd ? 'Cancels' : 'Renews'} {subscription.currentPeriodEnd instanceof Date ? subscription.currentPeriodEnd.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Unknown'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-8">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Subscription Required</h3>
                  <p className="text-sm text-gray-600">You need an active subscription to access Glide</p>
                </div>
              </div>
              <p className="text-sm text-gray-600">
                Choose a plan below to continue using Glide and unlock all AI-powered study features.
              </p>
            </div>
          )}

          {/* Token Balance Cards */}
          {isActive && !tokensLoading && (
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="text-sm text-gray-500 mb-1">Monthly</div>
                <div className="text-3xl font-semibold text-gray-900">{balance?.monthlyBalance || 0}</div>
                <div className="text-xs text-gray-400 mt-1">Resets monthly</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="text-sm text-gray-500 mb-1">Add-on</div>
                <div className="text-3xl font-semibold text-gray-900">{balance?.addonBalance || 0}</div>
                <div className="text-xs text-gray-400 mt-1">Never expires</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="text-sm text-gray-500 mb-1">Total</div>
                <div className="text-3xl font-semibold text-gray-900">{totalAvailable || 0}</div>
                <div className="text-xs text-gray-400 mt-1">Available now</div>
              </div>
            </div>
          )}

          {/* Plans */}
          <div>
            <h3 className="text-2xl font-semibold text-gray-900 mb-6">Plans</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Object.entries(PLAN_FEATURES).map(([planId, plan]) => {
                const isCurrentPlan = currentPlan === planId;
                const isPro = planId === 'pro';

                return (
                  <div
                    key={planId}
                    className={`relative rounded-xl border-2 bg-white p-6 transition-all shadow-sm hover:shadow-md ${
                      isCurrentPlan
                        ? 'border-gray-900 shadow-md'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {isPro && !isCurrentPlan && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-gray-900 text-white text-xs font-medium rounded-full">
                        Popular
                      </div>
                    )}
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1.5 mb-1">
                        <h4 className="text-lg font-semibold text-gray-900">{plan.name}</h4>
                        <button
                          onClick={() => setShowPlanInfo(!showPlanInfo)}
                          className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                          aria-label="Show plan details"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </button>
                      </div>
                      {plan.onSale ? (
                        <>
                          <div className="flex items-center justify-center gap-2 mb-1">
                            <div className="text-3xl font-semibold text-gray-900">${formatPrice(plan.salePrice)}</div>
                            <div className="text-lg text-gray-500 line-through">${plan.basePrice}</div>
                          </div>
                          <div className="text-sm text-gray-500 mb-4">per month</div>
                        </>
                      ) : (
                        <>
                          <div className="text-3xl font-semibold text-gray-900 mb-1">${plan.basePrice}</div>
                          <div className="text-sm text-gray-500 mb-4">per month</div>
                        </>
                      )}
                      <div className="text-sm text-gray-600 mb-6">{plan.tokens} tokens/mo</div>

                      {/* Plan Features Dropdown */}
                      {showPlanInfo && (
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg text-left">
                          <ul className="space-y-1.5 text-xs text-gray-600">
                            {plan.features.map((feature, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-gray-400 mt-0.5">•</span>
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <button
                        onClick={() => handleUpgradePlan(planId)}
                        disabled={isUpgrading || isCurrentPlan}
                        className={`w-full py-2.5 rounded-lg font-medium transition-all ${
                          isCurrentPlan
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-gray-900 text-white hover:bg-gray-800 cursor-pointer'
                        }`}
                      >
                        {isCurrentPlan ? 'Current' : isUpgrading ? 'Loading...' : 'Select'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Token Packs */}
          {isActive && (
            <div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-2">Token Packs</h3>
              <p className="text-sm text-gray-500 mb-6">One-time purchases that never expire</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {TOKEN_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    onClick={() => handlePurchaseTokens(pack.id)}
                    disabled={purchasingTokens}
                    className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 hover:border-gray-900 hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-left"
                  >
                    <div className="text-sm font-medium text-gray-900 mb-1">{pack.name}</div>
                    {pack.onSale ? (
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-xl sm:text-2xl font-semibold text-gray-900">${formatPrice(pack.salePrice)}</span>
                        <span className="text-sm text-gray-500 line-through">${pack.basePrice}</span>
                      </div>
                    ) : (
                      <div className="text-xl sm:text-2xl font-semibold text-gray-900 mb-1">${pack.basePrice}</div>
                    )}
                    {pack.onSale && (
                      <div className="text-xs font-medium text-green-600 mb-1">50% off</div>
                    )}
                    <div className="text-xs text-gray-500">{pack.tokens} tokens</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Management */}
          {isActive && (
            <div className="pt-6 border-t border-gray-200">
              <div className="flex flex-wrap items-center gap-4">
                {subscription?.stripeSubscriptionId && (
                  <>
                    <button
                      onClick={handleManageSubscription}
                      className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                    >
                      Manage billing
                    </button>
                    {!subscription?.cancelAtPeriodEnd && (
                      <button
                        onClick={handleCancelSubscription}
                        disabled={isCanceling}
                        className="px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 border border-red-300 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isCanceling ? 'Canceling...' : 'Cancel subscription'}
                      </button>
                    )}
                  </>
                )}
                <button
                  onClick={() => router.push('/settings?tab=subscription')}
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
                >
                  Go to Settings →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
