'use client';

import React, { useState } from 'react';
import { X, Coins, TrendingUp, Zap, ArrowRight } from 'lucide-react';
import { useTokens } from '../context/TokenContext';
import { useSubscription } from '../context/SubscriptionContext';
import { useAuth } from '../context/AuthContext';
import { getTokenPackPrice, getSubscriptionPrice, formatPrice } from '@/lib/pricing';

interface OutOfTokensModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requiredTokens?: number;
  toolName?: string;
}

const TOKEN_PACKS = [
  { id: 'starter', name: 'Starter Pack', tokens: 25, ...getTokenPackPrice('starter'), recommended: false },
  { id: 'standard', name: 'Standard Pack', tokens: 50, ...getTokenPackPrice('standard'), recommended: true },
  { id: 'power', name: 'Power Pack', tokens: 100, ...getTokenPackPrice('power'), recommended: false },
  { id: 'mega', name: 'Mega Pack', tokens: 250, ...getTokenPackPrice('mega'), recommended: false },
];

const PLAN_FEATURES = {
  glide: { tokens: 20, ...getSubscriptionPrice('glide', 'monthly'), name: 'Glide' },
  pro: { tokens: 100, ...getSubscriptionPrice('pro', 'monthly'), name: 'Pro' },
  ultimate: { tokens: 300, ...getSubscriptionPrice('ultimate', 'monthly'), name: 'Ultimate' },
};

export function OutOfTokensModal({ open, onOpenChange, requiredTokens, toolName }: OutOfTokensModalProps) {
  const { balance } = useTokens();
  const { subscription } = useSubscription();
  const { user } = useAuth();
  const [purchasing, setPurchasing] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [activeTab, setActiveTab] = useState<'purchase' | 'upgrade'>('purchase');

  const handleClose = () => {
    if (!purchasing && !upgrading) {
      onOpenChange(false);
    }
  };

  const handlePurchaseTokens = async (packId: string) => {
    if (!user) return;

    try {
      setPurchasing(true);
      const token = await user.getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await fetch(`${backendUrl}/api/tokens/purchase`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pack: packId }),
      });

      if (!response.ok) {
        throw new Error('Failed to create checkout session');
      }

      const data = await response.json();

      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Error purchasing tokens:', error);
      alert('Failed to start checkout. Please try again.');
      setPurchasing(false);
    }
  };

  const handleUpgradePlan = async (plan: string) => {
    if (!user) return;

    try {
      setUpgrading(true);
      const token = await user.getIdToken();
      const backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

      const response = await fetch(`${backendUrl}/api/stripe/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error('Failed to create checkout session');
      }

      const data = await response.json();

      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Error upgrading plan:', error);
      alert('Failed to start checkout. Please try again.');
      setUpgrading(false);
    }
  };

  if (!open) return null;

  const currentPlan = subscription?.plan;
  const totalAvailable = balance ? balance.monthlyBalance + balance.addonBalance : 0;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 backdrop-blur-sm bg-black/50 z-[9999] flex items-center justify-center p-4"
        onClick={handleClose}
      >
        {/* Modal */}
        <div
          className="bg-white rounded-lg shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center space-x-3">
              <Coins className="w-6 h-6 text-amber-500" />
              <h3 className="text-xl font-semibold text-[var(--primary-color)]">
                Out of Tokens
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={purchasing || upgrading}
              className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Status Message */}
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start space-x-3">
                <Zap className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-900">
                    {requiredTokens && toolName
                      ? `You need ${requiredTokens} tokens to use ${toolName}, but you only have ${totalAvailable}`
                      : `You've used all your tokens for this month`}
                  </p>
                  <p className="text-sm text-amber-700 mt-1">
                    Current balance: <span className="font-semibold">{balance?.monthlyBalance || 0}</span> monthly + <span className="font-semibold">{balance?.addonBalance || 0}</span> add-on = <span className="font-semibold">{totalAvailable}</span> total
                  </p>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex space-x-2 mb-6 border-b border-gray-200">
              <button
                onClick={() => setActiveTab('purchase')}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === 'purchase'
                    ? 'border-[var(--glide-blue)] text-[var(--glide-blue)]'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Buy Tokens Now
              </button>
              <button
                onClick={() => setActiveTab('upgrade')}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === 'upgrade'
                    ? 'border-[var(--glide-blue)] text-[var(--glide-blue)]'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Upgrade Plan
              </button>
            </div>

            {/* Token Purchase Tab */}
            {activeTab === 'purchase' && (
              <div>
                <p className="text-sm text-gray-600 mb-4">
                  Purchase add-on tokens that roll over indefinitely. Perfect for occasional high usage.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {TOKEN_PACKS.map((pack) => (
                    <div
                      key={pack.id}
                      className={`relative p-4 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md ${
                        pack.recommended
                          ? 'border-[var(--glide-blue)] bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {pack.recommended && (
                        <div className="absolute -top-2 right-4 px-2 py-0.5 bg-[var(--glide-blue)] text-white text-xs font-semibold rounded">
                          BEST VALUE
                        </div>
                      )}
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-gray-900">{pack.name}</h4>
                        {pack.onSale ? (
                          <div className="flex items-center gap-1">
                            <span className="text-lg font-bold text-[var(--glide-blue)]">${formatPrice(pack.salePrice)}</span>
                            <span className="text-sm text-gray-500 line-through">${pack.basePrice}</span>
                          </div>
                        ) : (
                          <span className="text-lg font-bold text-[var(--glide-blue)]">${pack.basePrice}</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-3">
                        <span className="font-semibold text-amber-600">{pack.tokens} tokens</span> - Rolls over forever
                      </p>
                      <button
                        onClick={() => handlePurchaseTokens(pack.id)}
                        disabled={purchasing}
                        className="w-full px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                      >
                        {purchasing ? (
                          <span>Processing...</span>
                        ) : (
                          <>
                            <span>Purchase</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upgrade Plan Tab */}
            {activeTab === 'upgrade' && (
              <div>
                <p className="text-sm text-gray-600 mb-4">
                  Upgrade your plan for more monthly tokens. Monthly tokens reset each billing cycle.
                </p>
                <div className="space-y-4">
                  {Object.entries(PLAN_FEATURES).map(([planId, plan]) => {
                    const isCurrentPlan = currentPlan === planId;
                    const isDowngrade = currentPlan && PLAN_FEATURES[currentPlan]?.tokens > plan.tokens;

                    return (
                      <div
                        key={planId}
                        className={`p-4 border-2 rounded-lg ${
                          isCurrentPlan
                            ? 'border-green-500 bg-green-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <h4 className="font-semibold text-gray-900">{plan.name}</h4>
                              {isCurrentPlan && (
                                <span className="px-2 py-0.5 bg-green-500 text-white text-xs font-semibold rounded">
                                  CURRENT
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">
                              <span className="font-semibold text-amber-600">{plan.tokens} tokens/month</span> -
                              {plan.onSale ? (
                                <>
                                  <span className="font-bold text-green-600"> ${formatPrice(plan.salePrice)}/mo</span>
                                  <span className="text-gray-500 line-through ml-1">${plan.basePrice}/mo</span>
                                </>
                              ) : (
                                <span> ${plan.basePrice}/mo</span>
                              )}
                            </p>
                          </div>
                          <button
                            onClick={() => handleUpgradePlan(planId)}
                            disabled={upgrading || isCurrentPlan}
                            className={`px-4 py-2 rounded-md transition-colors flex items-center space-x-2 ${
                              isCurrentPlan
                                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                : isDowngrade
                                ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                : 'bg-[var(--glide-blue)] text-white hover:bg-blue-600'
                            } disabled:opacity-50`}
                          >
                            {upgrading ? (
                              <span>Processing...</span>
                            ) : isCurrentPlan ? (
                              <span>Current Plan</span>
                            ) : isDowngrade ? (
                              <span>Downgrade</span>
                            ) : (
                              <>
                                <TrendingUp className="w-4 h-4" />
                                <span>Upgrade</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-200 bg-gray-50">
            <p className="text-xs text-gray-500 text-center">
              Questions? Check your <a href="/settings" className="text-[var(--glide-blue)] hover:underline">settings</a> for subscription details
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
