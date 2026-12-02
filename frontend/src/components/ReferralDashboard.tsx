'use client';

import React, { useState, useEffect } from 'react';
import { Gift, Users, Coins, TrendingUp, Share2, ExternalLink } from 'lucide-react';
import { useReferral } from '@/hooks/useReferral';
import { ReferralShareModal } from './ReferralShareModal';
import { referralService, ReferralEvent } from '@/services/referralService';

interface ReferralDashboardProps {
  userId: string;
}

export function ReferralDashboard({ userId }: ReferralDashboardProps) {
  const { referralCode, stats, loading, error } = useReferral(userId);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [history, setHistory] = useState<ReferralEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setHistoryLoading(true);
        const data = await referralService.getHistory(10);
        setHistory(data);
      } catch (err) {
        console.error('Error fetching referral history:', err);
      } finally {
        setHistoryLoading(false);
      }
    };

    if (userId) {
      fetchHistory();
    }
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-[var(--text-secondary)]">Loading referral data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center">
        <p className="text-red-600 dark:text-red-400 font-medium">Error loading referral data</p>
        <p className="text-red-500 dark:text-red-400 text-sm mt-1">{error}</p>
      </div>
    );
  }

  const referralLink = referralCode
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register?ref=${referralCode}`
    : '';

  return (
    <>
      {/* How It Works Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Gift className="w-5 h-5 text-[var(--primary-color)]" />
            <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)]">How It Works</h3>
          </div>
          <button
            onClick={() => setIsShareModalOpen(true)}
            className="course-action-primary px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors font-medium flex items-center gap-2 text-sm cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Share Link
          </button>
        </div>
        <p className="text-sm text-[var(--secondary-color)] mb-4">
          Share your referral link with friends. When they sign up, you both get 50 free AI tokens!
        </p>

        {/* Referral Code Display */}
        <div className="bg-[var(--input-bg)] rounded-lg p-4 border border-[var(--border)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--secondary-color)] mb-1">Your Referral Code</p>
              <span className="text-xl font-bold text-[var(--primary-color)] tracking-wider">
                {referralCode || 'Loading...'}
              </span>
            </div>
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="text-[var(--glide-blue)] hover:text-[var(--blue-accent-hover)] transition-colors flex items-center gap-1 text-sm font-medium cursor-pointer"
            >
              View Link
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Your Stats</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Total Referrals */}
          <div className="bg-[var(--input-bg)] rounded-lg p-4 border border-[var(--border)]">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-sm text-[var(--text-secondary)]">Total Referrals</p>
            </div>
            <p className="text-2xl font-bold text-[var(--primary-color)]">{stats?.totalReferrals || 0}</p>
          </div>

          {/* Tokens Earned */}
          <div className="bg-[var(--input-bg)] rounded-lg p-4 border border-[var(--border)]">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <Coins className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <p className="text-sm text-[var(--text-secondary)]">Tokens Earned</p>
            </div>
            <p className="text-2xl font-bold text-[var(--primary-color)]">{stats?.tokensEarned || 0}</p>
          </div>

          {/* Conversion Rate */}
          <div className="bg-[var(--input-bg)] rounded-lg p-4 border border-[var(--border)]">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-sm text-[var(--text-secondary)]">Conversion Rate</p>
            </div>
            <p className="text-2xl font-bold text-[var(--primary-color)]">{stats?.conversionRate || 0}%</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {stats?.totalClicks || 0} clicks → {stats?.totalReferrals || 0} signups
            </p>
          </div>
        </div>
      </div>

      {/* Recent Activity Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Recent Activity</h3>

        {historyLoading ? (
          <div className="text-center py-8">
            <div className="w-8 h-8 border-4 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[var(--secondary-color)] text-sm mt-3">Loading history...</p>
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-8">
            <div className="p-3 bg-[var(--input-bg)] rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Users className="w-6 h-6 text-[var(--text-secondary)]" />
            </div>
            <p className="text-[var(--secondary-color)] font-medium text-sm">No referrals yet</p>
            <p className="text-[var(--text-secondary)] text-xs mt-1">Share your link to start earning tokens!</p>
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="course-action-primary mt-4 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors font-medium text-sm cursor-pointer"
            >
              Share Now
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((event) => (
              <div
                key={event.id}
                className="flex items-center justify-between p-4 bg-[var(--input-bg)] rounded-lg border border-[var(--border)]"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <Coins className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="font-medium text-[var(--primary-color)] text-sm">
                      {event.eventType === 'referral_signup'
                        ? 'New referral signed up!'
                        : 'Referral bonus received'}
                    </p>
                    <p className="text-xs text-[var(--secondary-color)]">
                      {event.newUserEmail
                        ? `${event.newUserEmail.substring(0, 3)}***@${event.newUserEmail.split('@')[1]}`
                        : 'New user'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-600 text-sm">+{event.tokensAwarded} tokens</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {new Date(event.timestamp).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Referral Share Modal */}
      <ReferralShareModal
        open={isShareModalOpen}
        onOpenChange={setIsShareModalOpen}
        referralCode={referralCode}
        referralLink={referralLink}
      />
    </>
  );
}
