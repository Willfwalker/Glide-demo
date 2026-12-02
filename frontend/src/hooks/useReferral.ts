import { useState, useEffect } from 'react';
import { referralService, ReferralStats } from '@/services/referralService';

export function useReferral(userId: string | null) {
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch referral code and stats on mount
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const fetchReferralData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch both code and stats in parallel
        const [code, statsData] = await Promise.all([
          referralService.getReferralCode(),
          referralService.getStats(),
        ]);

        setReferralCode(code);
        setStats(statsData);
      } catch (err) {
        console.error('Error fetching referral data:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch referral data');
      } finally {
        setLoading(false);
      }
    };

    fetchReferralData();
  }, [userId]);

  // Refresh stats manually
  const refreshStats = async () => {
    if (!userId) return;

    try {
      setError(null);
      const statsData = await referralService.getStats();
      setStats(statsData);
    } catch (err) {
      console.error('Error refreshing referral stats:', err);
      setError(err instanceof Error ? err.message : 'Failed to refresh stats');
    }
  };

  // Share referral via different methods
  const shareReferral = async (method: 'copy' | 'email' | 'twitter' | 'whatsapp') => {
    if (!referralCode) {
      throw new Error('Referral code not available');
    }

    const referralLink = `${window.location.origin}/register?ref=${referralCode}`;

    switch (method) {
      case 'copy':
        await navigator.clipboard.writeText(referralLink);
        break;

      case 'email':
        const emailSubject = encodeURIComponent('Join Glide Study and Get Free Tokens!');
        const emailBody = encodeURIComponent(
          `Hey! I've been using Glide Study for my classes and it's amazing. Sign up with my referral link and we both get 50 free AI tokens!\n\n${referralLink}`
        );
        window.open(`mailto:?subject=${emailSubject}&body=${emailBody}`, '_blank');
        break;

      case 'twitter':
        const twitterText = encodeURIComponent(
          `Just joined @GlideStudy - the best AI study platform for students! Get 50 free tokens when you sign up with my link:`
        );
        window.open(`https://twitter.com/intent/tweet?text=${twitterText}&url=${encodeURIComponent(referralLink)}`, '_blank');
        break;

      case 'whatsapp':
        const whatsappText = encodeURIComponent(
          `Hey! Check out Glide Study - it's an AI-powered study platform that's been super helpful. Sign up with my link and we both get 50 free tokens: ${referralLink}`
        );
        window.open(`https://wa.me/?text=${whatsappText}`, '_blank');
        break;

      default:
        throw new Error(`Unknown share method: ${method}`);
    }
  };

  return {
    referralCode,
    stats,
    loading,
    error,
    refreshStats,
    shareReferral,
  };
}
