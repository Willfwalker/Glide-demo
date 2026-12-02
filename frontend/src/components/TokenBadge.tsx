'use client';

import React, { useState } from 'react';
import { Coins, TrendingDown, TrendingUp, Info } from 'lucide-react';
import { useTokens } from '../context/TokenContext';
import { useSubscription } from '../context/SubscriptionContext';

export function TokenBadge() {
  const { balance, totalAvailable, loading } = useTokens();
  const { subscription } = useSubscription();
  const [showDetails, setShowDetails] = useState(false);

  if (loading || !balance) {
    return (
      <div className="flex items-center space-x-2 px-3 py-1.5 bg-gray-100 rounded-full">
        <Coins className="w-4 h-4 text-gray-400 animate-pulse" />
        <span className="text-sm text-gray-400">...</span>
      </div>
    );
  }

  // Check if user is on trial
  const isOnTrial = subscription?.status === 'trialing';
  const trialEnd = subscription?.trialEnd;

  // Calculate days remaining in trial
  let daysRemaining = 0;
  if (isOnTrial && trialEnd) {
    const now = new Date();
    const endDate = trialEnd instanceof Date ? trialEnd : trialEnd.toDate();
    const diffTime = endDate.getTime() - now.getTime();
    daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  const isLow = totalAvailable < 10;
  const isEmpty = totalAvailable === 0;

  return (
    <div className="relative">
      {/* Main Badge */}
      <button
        onClick={() => setShowDetails(!showDetails)}
        className={`flex items-center space-x-2 px-3 py-1.5 rounded-full transition-all hover:shadow-md ${
          isOnTrial
            ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600'
            : isEmpty
            ? 'bg-red-100 text-red-700 hover:bg-red-200'
            : isLow
            ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
            : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
        }`}
      >
        <Coins className="w-4 h-4" />
        <span className="text-sm font-semibold">{totalAvailable}</span>
        {isOnTrial && daysRemaining > 0 && (
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">
            {daysRemaining}d trial
          </span>
        )}
        <Info className="w-3 h-3 opacity-60" />
      </button>

      {/* Details Dropdown */}
      {showDetails && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-[100]"
            onClick={() => setShowDetails(false)}
          />

          {/* Dropdown */}
          <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-[101] overflow-hidden">
            {/* Header */}
            <div className={`p-4 ${isOnTrial ? 'bg-gradient-to-r from-blue-500 to-purple-600' : 'bg-gradient-to-r from-blue-500 to-blue-600'} text-white`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">{isOnTrial ? 'Free Trial Active!' : 'Token Balance'}</h3>
                <Coins className="w-5 h-5" />
              </div>
              <div className="text-3xl font-bold">{totalAvailable}</div>
              <p className="text-xs text-blue-100 mt-1">
                {isOnTrial ? `Ultimate Plan • ${daysRemaining} days remaining` : 'Total available tokens'}
              </p>
            </div>

            {/* Trial Info Banner */}
            {isOnTrial && (
              <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 border-b border-purple-100">
                <div className="flex items-start space-x-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full mt-1.5 flex-shrink-0 animate-pulse"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      You are on a <span className="font-bold text-purple-700">14-day free trial</span>
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      <strong>550 total tokens:</strong> 300 monthly (trial) + 250 bonus tokens
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      💡 Monthly tokens are used first. After trial, your 250 bonus tokens roll over!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Breakdown */}
            <div className="p-4 space-y-3">
              {/* Monthly Tokens */}
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center space-x-2">
                  <TrendingDown className="w-4 h-4 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Monthly Tokens</p>
                    <p className="text-xs text-gray-500">Used first • Resets monthly</p>
                  </div>
                </div>
                <span className="text-lg font-bold text-blue-600">{balance.monthlyBalance}</span>
              </div>

              {/* Add-on Tokens */}
              <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                <div className="flex items-center space-x-2">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Bonus Tokens</p>
                    <p className="text-xs text-gray-500">Rolls over • Never expires</p>
                  </div>
                </div>
                <span className="text-lg font-bold text-amber-600">{balance.addonBalance}</span>
              </div>

              {/* Usage Stats */}
              <div className="pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">Used this period:</span>
                  <span className="font-semibold text-gray-900">{balance.currentPeriodUsed}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Total lifetime used:</span>
                  <span className="font-semibold text-gray-900">{balance.totalUsed}</span>
                </div>
              </div>

              {/* Current Plan */}
              {subscription?.plan && (
                <div className="pt-3 border-t border-gray-200">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Current Plan:</span>
                    <span className="font-semibold text-[var(--glide-blue)] capitalize">
                      {subscription.plan}
                    </span>
                  </div>
                </div>
              )}

              {/* Warning Message */}
              {isLow && !isEmpty && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-xs text-amber-800">
                    Your token balance is running low. Consider purchasing more tokens or upgrading your plan.
                  </p>
                </div>
              )}

              {isEmpty && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-xs text-red-800 font-medium">
                    You are out of tokens! Purchase more tokens or upgrade your plan to continue using AI features.
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex space-x-2 pt-2">
                <a
                  href="/settings?tab=subscription"
                  className="flex-1 px-3 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-md hover:bg-blue-600 transition-colors text-center"
                  onClick={() => setShowDetails(false)}
                >
                  Manage
                </a>
                <a
                  href="/settings?tab=subscription&action=buy-tokens"
                  className="flex-1 px-3 py-2 bg-amber-500 text-white text-sm font-medium rounded-md hover:bg-amber-600 transition-colors text-center"
                  onClick={() => setShowDetails(false)}
                >
                  Buy Tokens
                </a>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
