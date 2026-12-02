'use client';

import React, { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { getSubscriptionPrice, formatPrice, SALE_CONFIG } from '@/lib/pricing';

interface PlanSelectionProps {
  onSelectPlan: (plan: string, billingInterval: 'month' | 'year') => void;
  loading?: boolean;
  showTrialEndedMessage?: boolean;
}

export function PlanSelection({ onSelectPlan, loading = false, showTrialEndedMessage = false }: PlanSelectionProps) {
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month');

  const plans = {
    month: {
      glide: {
        name: 'Glide',
        ...getSubscriptionPrice('glide', 'monthly'),
        tokens: 20,
        description: 'Perfect for light usage',
        features: [
          '20 AI tokens per month',
          '2 AI lecture notes',
          '10 flashcard sets',
          '6 study guides',
          'All core features',
          'AI-powered study tools'
        ]
      },
      pro: {
        name: 'Pro',
        ...getSubscriptionPrice('pro', 'monthly'),
        tokens: 100,
        description: 'Most popular for students',
        features: [
          '100 AI tokens per month',
          '10 AI lecture notes',
          '50 flashcard sets',
          '33 study guides',
          'Priority processing',
          'Advanced analytics'
        ],
        popular: true
      },
      ultimate: {
        name: 'Ultimate',
        ...getSubscriptionPrice('ultimate', 'monthly'),
        tokens: 300,
        description: 'Maximum productivity',
        features: [
          '300 AI tokens per month',
          '30 AI lecture notes',
          '150 flashcard sets',
          '100 study guides',
          'Fastest processing',
          'Premium support'
        ]
      }
    },
    year: {
      glide: {
        name: 'Glide',
        ...getSubscriptionPrice('glide', 'annual'),
        monthlyEquivalent: getSubscriptionPrice('glide', 'annual').salePrice / 12,
        tokens: 20,
        description: 'Perfect for light usage',
        features: [
          '20 AI tokens per month',
          '2 AI lecture notes',
          '10 flashcard sets',
          '6 study guides',
          'All core features',
          'AI-powered study tools'
        ]
      },
      pro: {
        name: 'Pro',
        ...getSubscriptionPrice('pro', 'annual'),
        monthlyEquivalent: getSubscriptionPrice('pro', 'annual').salePrice / 12,
        tokens: 100,
        description: 'Most popular for students',
        features: [
          '100 AI tokens per month',
          '10 AI lecture notes',
          '50 flashcard sets',
          '33 study guides',
          'Priority processing',
          'Advanced analytics'
        ],
        popular: true
      },
      ultimate: {
        name: 'Ultimate',
        ...getSubscriptionPrice('ultimate', 'annual'),
        monthlyEquivalent: getSubscriptionPrice('ultimate', 'annual').salePrice / 12,
        tokens: 300,
        description: 'Maximum productivity',
        features: [
          '300 AI tokens per month',
          '30 AI lecture notes',
          '150 flashcard sets',
          '100 study guides',
          'Fastest processing',
          'Premium support'
        ]
      }
    }
  };

  const currentPlans = plans[billingInterval];

  return (
    <div className="max-w-6xl mx-auto">
      {/* Trial Ended Message */}
      {showTrialEndedMessage && (
        <div className="mb-8 p-6 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl">
          <div className="flex items-start space-x-3">
            <Sparkles className="w-6 h-6 text-purple-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Your free trial has ended</h3>
              <p className="text-sm text-gray-600 mt-1">
                Thanks for trying Glide! <strong>Your 250 bonus tokens are still yours!</strong> Choose a plan below to get monthly tokens and continue using all features.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Choose Your Plan</h2>
        <p className="text-gray-600">
          {SALE_CONFIG.enabled
            ? `Get ${SALE_CONFIG.discountPercent}% off all plans! Limited time offer.`
            : 'Start your 14-day free trial today. Cancel anytime.'}
        </p>
      </div>

      {/* Billing Toggle */}
      <div className="flex items-center justify-center mb-8">
        <div className="inline-flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setBillingInterval('month')}
            className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
              billingInterval === 'month'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Monthly
            {SALE_CONFIG.enabled && (
              <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
                {SALE_CONFIG.discountPercent}% OFF
              </span>
            )}
          </button>
          <button
            onClick={() => setBillingInterval('year')}
            className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
              billingInterval === 'year'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Annual
            {SALE_CONFIG.enabled && (
              <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
                {SALE_CONFIG.discountPercent}% OFF
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Object.entries(currentPlans).map(([planId, plan]) => (
          <div
            key={planId}
            className={`relative bg-white rounded-2xl border-2 p-6 ${
              plan.popular
                ? 'border-purple-500 shadow-xl scale-105'
                : 'border-gray-200 shadow-lg hover:border-purple-300'
            } transition-all`}
          >
            {/* Popular Badge */}
            {plan.popular && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-purple-500 to-blue-500 text-white px-4 py-1 rounded-full text-xs font-semibold">
                MOST POPULAR
              </div>
            )}

            {/* Plan Header */}
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">{plan.name}</h3>
              <p className="text-sm text-gray-600 mb-4">{plan.description}</p>

              {/* Pricing */}
              <div className="mb-2">
                {billingInterval === 'month' && (
                  <>
                    {plan.onSale ? (
                      <>
                        <div className="flex items-center justify-center space-x-2">
                          <span className="text-3xl font-bold text-gray-900">${formatPrice(plan.salePrice)}</span>
                          <span className="text-lg text-gray-500 line-through">${plan.basePrice}</span>
                        </div>
                        <p className="text-xs text-green-600 font-medium mt-1">{plan.discountPercent}% off ongoing!</p>
                      </>
                    ) : (
                      <div className="text-3xl font-bold text-gray-900">${plan.basePrice}/month</div>
                    )}
                  </>
                )}
                {billingInterval === 'year' && (
                  <>
                    {plan.onSale ? (
                      <>
                        <div className="flex items-center justify-center space-x-2">
                          <span className="text-3xl font-bold text-gray-900">${formatPrice(plan.salePrice)}</span>
                          <span className="text-lg text-gray-500 line-through">${plan.basePrice}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">${formatPrice(plan.monthlyEquivalent)}/month</p>
                        <p className="text-xs text-green-600 font-medium mt-1">{plan.discountPercent}% off ongoing!</p>
                      </>
                    ) : (
                      <>
                        <div className="text-3xl font-bold text-gray-900">${plan.basePrice}/year</div>
                        <p className="text-sm text-gray-600 mt-1">${formatPrice(plan.monthlyEquivalent)}/month</p>
                      </>
                    )}
                  </>
                )}
              </div>

              {/* Tokens */}
              <div className="inline-flex items-center space-x-1 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
                <span>{plan.tokens} tokens/month</span>
              </div>
            </div>

            {/* Features */}
            <ul className="space-y-3 mb-6">
              {plan.features.map((feature, idx) => (
                <li key={idx} className="flex items-start space-x-2 text-sm">
                  <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>

            {/* CTA Button */}
            <button
              onClick={() => onSelectPlan(planId, billingInterval)}
              disabled={loading}
              className={`w-full py-3 rounded-lg font-semibold transition-all ${
                plan.popular
                  ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white hover:from-purple-600 hover:to-blue-600'
                  : 'bg-gray-900 text-white hover:bg-gray-800'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {loading ? 'Processing...' : 'Get Started'}
            </button>
          </div>
        ))}
      </div>

      {/* Fine Print */}
      <div className="mt-8 text-center text-xs text-gray-500">
        <p>All plans include a 14-day money-back guarantee. Cancel anytime.</p>
      </div>
    </div>
  );
}
