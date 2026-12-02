import { auth } from '../config/firebase';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const joinUrl = (base: string, path: string): string => {
  const baseUrl = base.endsWith('/') ? base.slice(0, -1) : base;
  const pathUrl = path.startsWith('/') ? path.slice(1) : path;
  return `${baseUrl}/${pathUrl}`;
};

const getIdToken = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return user.getIdToken();
};

export interface SessionData {
  sessionId: string;
  referralCode: string;
  expiresAt: string;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  referrerUserId?: string;
  clickId?: string;
}

export interface ReferralStats {
  code: string;
  totalReferrals: number;
  tokensEarned: number;
  totalClicks: number;
  conversionRate: number;
  wasReferred: boolean;
  referredBy: string | null;
  referredByCode: string | null;
}

export interface ReferralEvent {
  id: string;
  eventType: string;
  timestamp: Date;
  newUserUid?: string | null;
  newUserEmail?: string | null;
  tokensAwarded?: number;
  referralCode?: string;
  metadata?: Record<string, any>;
}

export const referralService = {
  /**
   * Get or generate user's referral code
   */
  async getReferralCode(): Promise<string> {
    const token = await getIdToken();
    const url = joinUrl(API_URL, 'referral/code');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get referral code: ${response.statusText}`);
    }

    const data = await response.json();
    return data.code;
  },

  /**
   * Track referral link click (public endpoint, no auth required)
   * @param code - Referral code from URL parameter
   */
  async trackClick(code: string): Promise<SessionData> {
    const url = joinUrl(API_URL, 'referral/track-click');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        referralCode: code,
        // IP and user agent will be automatically captured by backend from request headers
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `Failed to track click: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      sessionId: data.sessionId,
      referralCode: data.referralCode,
      expiresAt: data.expiresAt,
    };
  },

  /**
   * Validate referral code during signup (public endpoint)
   * @param code - Referral code
   * @param sessionId - Session ID from trackClick
   */
  async validateCode(code: string, sessionId: string): Promise<ValidationResult> {
    const url = joinUrl(API_URL, 'referral/validate');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code, sessionId }),
    });

    if (!response.ok) {
      throw new Error(`Failed to validate code: ${response.statusText}`);
    }

    const data = await response.json();
    return data;
  },

  /**
   * Get referral statistics for authenticated user
   */
  async getStats(): Promise<ReferralStats> {
    const token = await getIdToken();
    const url = joinUrl(API_URL, 'referral/stats');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get referral stats: ${response.statusText}`);
    }

    const data = await response.json();
    return data.stats;
  },

  /**
   * Get referral history for authenticated user
   * @param limit - Number of events to return (default: 20)
   */
  async getHistory(limit: number = 20): Promise<ReferralEvent[]> {
    const token = await getIdToken();
    const url = joinUrl(API_URL, `referral/history?limit=${limit}`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get referral history: ${response.statusText}`);
    }

    const data = await response.json();

    // Convert timestamp strings to Date objects
    return data.history.map((event: any) => ({
      ...event,
      timestamp: new Date(event.timestamp),
    }));
  },
};
