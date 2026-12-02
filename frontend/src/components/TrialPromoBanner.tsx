'use client';

import React from 'react';
import { Sparkles, ArrowRight, Gift } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function TrialPromoBanner() {
  const router = useRouter();

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-purple-600 via-blue-600 to-purple-600 rounded-2xl p-6 mb-6 text-white shadow-xl">
      {/* Animated Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,_rgba(255,255,255,0.8),transparent_50%)]"></div>
      </div>

      {/* Content */}
      <div className="relative z-10">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-3">
              <Sparkles className="w-6 h-6 animate-pulse" />
              <h3 className="text-2xl font-bold">Start Your Free 14-Day Trial</h3>
            </div>

            <p className="text-white/90 text-lg mb-4 max-w-2xl">
              Get instant access to all premium study tools with <span className="font-bold">Ultimate Plan</span> features
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
              <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm rounded-lg p-3">
                <Sparkles className="w-5 h-5 flex-shrink-0" />
                <div>
                  <div className="font-semibold">550 Total Tokens</div>
                  <div className="text-xs text-white/80">300 monthly + 250 bonus</div>
                </div>
              </div>
              <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm rounded-lg p-3">
                <Gift className="w-5 h-5 flex-shrink-0" />
                <div>
                  <div className="font-semibold">250 Tokens Roll Over</div>
                  <div className="text-xs text-white/80">Yours to keep forever</div>
                </div>
              </div>
              <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm rounded-lg p-3">
                <Sparkles className="w-5 h-5 flex-shrink-0" />
                <div>
                  <div className="font-semibold">All Premium Features</div>
                  <div className="text-xs text-white/80">Full Ultimate access</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => router.push('/settings?tab=subscription')}
                className="inline-flex items-center space-x-2 bg-white text-purple-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                <span>Start Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="text-sm text-white/80">
                No credit card required • Cancel anytime
              </div>
            </div>
          </div>

          {/* Decorative Element */}
          <div className="hidden lg:block">
            <div className="w-32 h-32 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-sm">
              <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center">
                <Sparkles className="w-12 h-12 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
