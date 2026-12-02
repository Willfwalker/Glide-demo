'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import {
  Settings,
  User,
  Shield,
  LogOut,
  Globe,
  Clock,
  Eye,
  Calculator,
  CreditCard,
  ExternalLink,
  AlertCircle,
  CheckCircle,
  Users,
  Bug,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSidebarPreferences } from '@/hooks/useSidebarPreferences';
import { useUserSettings } from '@/hooks/useUserSettings';
import { useSubscription } from '@/context/SubscriptionContext';
import { useTokens } from '@/context/TokenContext';
import { SidebarSettingsModal } from '@/components/SidebarSettingsModal';
import { GoogleCalendarSettings } from '@/components/GoogleCalendarSettings';
import { accountService } from '@/services/accountService';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { PlanSelection } from '@/components/PlanSelection';
import { ChangePlanModal } from '@/components/ChangePlanModal';
import { ScheduledChangeCard } from '@/components/ScheduledChangeCard';
import { ReferralDashboard } from '@/components/ReferralDashboard';
import { FeedbackModal } from '@/components/FeedbackModal';
import { createSubscriptionCheckout, createCustomerPortal, cancelSubscription, purchaseTokens, cancelScheduledChange } from '@/services/api';
import { getSubscriptionPrice, getTokenPackPrice, formatPrice, SALE_CONFIG } from '@/lib/pricing';
import { getLatestPatchNotes } from '@/lib/patchNotes';

// Define Auth context interface
interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

export default function SettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth() as AuthContextType;
  const [isSidebarModalOpen, setIsSidebarModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('account');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [purchasingTokens, setPurchasingTokens] = useState(false);
  const [showChangePlanModal, setShowChangePlanModal] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month');
  const [isWhatsNewExpanded, setIsWhatsNewExpanded] = useState(false);
  const { preferences, loading: sidebarLoading, error: sidebarError, savePreferences, resetPreferences } = useSidebarPreferences();
  const {
    settings,
    loading: settingsLoading,
    error: settingsError,
    saveSettings,
    updateProfile,
    updateEmailPreferences,
    updateDisplay,
    updatePrivacy,
    updateAcademic
  } = useUserSettings();
  const { subscription, loading: subscriptionLoading, refreshSubscription } = useSubscription();
  const { balance, totalAvailable, loading: tokensLoading, refreshBalance } = useTokens();

  // Define tabs configuration
  const tabs = useMemo(() => ([
    { id: 'account', label: 'Account', icon: User },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'referral', label: 'Referrals', icon: Users },
    { id: 'preferences', label: 'Preferences', icon: Settings },
    { id: 'privacy', label: 'Privacy', icon: Shield },
  ]), []);

  // Handle checkout completion
  useEffect(() => {
    const sessionId = searchParams?.get('session_id');
    const tokenPurchase = searchParams?.get('token_purchase');
    const tab = searchParams?.get('tab');

    // Set active tab from URL
    if (tab && tabs.some(t => t.id === tab)) {
      setActiveTab(tab);
    }

    // Handle successful checkout session
    if (sessionId) {
      setCheckoutSuccess('subscription');
      // Refresh subscription data after a short delay to allow webhook to process
      const timer = setTimeout(async () => {
        await refreshSubscription();
        await refreshBalance();
      }, 2000);

      // Clean up URL parameters after 5 seconds
      const cleanupTimer = setTimeout(() => {
        setCheckoutSuccess(null);
        router.replace('/settings?tab=subscription');
      }, 5000);

      return () => {
        clearTimeout(timer);
        clearTimeout(cleanupTimer);
      };
    }

    // Handle successful token purchase
    if (tokenPurchase === 'success') {
      setCheckoutSuccess('tokens');
      // Refresh token balance
      const timer = setTimeout(async () => {
        await refreshBalance();
      }, 2000);

      const cleanupTimer = setTimeout(() => {
        setCheckoutSuccess(null);
        router.replace('/settings?tab=subscription');
      }, 5000);

      return () => {
        clearTimeout(timer);
        clearTimeout(cleanupTimer);
      };
    }
  }, [searchParams, router, refreshSubscription, refreshBalance, tabs]);

  const handleSaveSidebarSettings = async (newPreferences: typeof preferences) => {
    try {
      await savePreferences(newPreferences);
      setIsSidebarModalOpen(false);
    } catch (error) {
      console.error('Failed to save sidebar settings:', error);
    }
  };

  const handleResetSidebar = async () => {
    if (confirm('Are you sure you want to reset your sidebar to the default layout? This action cannot be undone.')) {
      try {
        await resetPreferences();
      } catch (error) {
        console.error('Failed to reset sidebar:', error);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/login');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  };

  const handleDeleteAccount = async () => {
    // Determine user identifier (email or phone number)
    const userIdentifier = user?.email || settings.profile.phoneNumber;
    const identifierType = user?.email ? 'email' : 'phone number';

    if (!userIdentifier) {
      alert('Unable to verify user account. Please contact support.');
      return;
    }

    // Show confirmation dialog
    const confirmed = window.confirm(
      `⚠️ WARNING: This action is PERMANENT and CANNOT be undone!\n\n` +
      `This will permanently delete:\n` +
      `• Your account and authentication\n` +
      `• All your courses and assignments\n` +
      `• All your study materials (flashcards, notes, etc.)\n` +
      `• All your calendar events and todos\n` +
      `• All your settings and preferences\n\n` +
      `Type your ${identifierType} (${userIdentifier}) in the next prompt to confirm deletion.`
    );

    if (!confirmed) {
      return;
    }

    // Ask for confirmation
    const userConfirmation = window.prompt(
      `Please type your ${identifierType} to confirm account deletion:\n\n${userIdentifier}`
    );

    if (userConfirmation !== userIdentifier) {
      alert(`${identifierType === 'email' ? 'Email' : 'Phone number'} confirmation does not match. Account deletion cancelled.`);
      return;
    }

    try {
      setIsDeleting(true);
      await accountService.deleteAccount(userIdentifier);

      // Account deleted successfully - redirect to home page
      alert('Your account has been permanently deleted. You will now be redirected to the home page.');
      window.location.href = '/';
    } catch (error) {
      console.error('Failed to delete account:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      alert(`Failed to delete account: ${errorMessage}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveSettings = async (newSettings?: typeof settings) => {
    try {
      setIsSaving(true);
      await saveSettings(newSettings || settings);
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Failed to save settings:', error);
      // Error is already handled in the context with user feedback
    } finally {
      setIsSaving(false);
    }
  };

  // Helper function to mark changes as unsaved
  const markAsUnsaved = () => {
    setHasUnsavedChanges(true);
  };

  // Helper function to handle Canvas API key input
  const handleCanvasApiKeyChange = (value: string) => {
    // If the value contains asterisks, it means it's the masked version
    // Only update if the user is actually typing new content
    if (!value.includes('*') || value.length > (settings.profile.canvasApiKey?.length || 0)) {
      updateProfile({ canvasApiKey: value });
      markAsUnsaved();
    }
  };

  // Render content based on active tab
  const renderTabContent = () => {
    switch (activeTab) {
      case 'account':
        return renderAccountTab();
      case 'subscription':
        return renderSubscriptionTab();
      case 'referral':
        return renderReferralTab();
      case 'preferences':
        return renderPreferencesTab();
      case 'privacy':
        return renderPrivacyTab();
      default:
        return renderAccountTab();
    }
  };

  // Individual tab render functions
  const renderReferralTab = () => (
    <div className="space-y-6">
      <div className="flex items-center mb-4">
        <Users className="w-6 h-6 text-[var(--primary-color)] mr-3" />
        <h2 className="text-xl font-semibold text-[var(--primary-color)]">Referral Program</h2>
      </div>
      {user && <ReferralDashboard userId={user.uid} />}
    </div>
  );

  const renderAccountTab = () => (
    <div className="space-y-6">
      <div className="flex items-center">
        <User className="w-6 h-6 text-[var(--primary-color)] mr-3" />
        <h2 className="text-xl font-semibold text-[var(--primary-color)]">Account Settings</h2>
      </div>

      {/* Profile Information Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Profile Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-[var(--secondary-color)] mb-1">Display Name</label>
            <input
              type="text"
              value={settings.profile.displayName || user?.displayName || ''}
              onChange={(e) => {
                updateProfile({ displayName: e.target.value });
                markAsUnsaved();
              }}
              placeholder="Enter your display name"
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--input-bg)] text-[var(--primary-color)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm text-[var(--secondary-color)] mb-1">Institution</label>
            <input
              type="text"
              value={settings.profile.institutionName || 'Not provided'}
              disabled
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--muted)] text-[var(--secondary-color)] cursor-not-allowed"
            />
            <p className="text-xs text-[var(--text-secondary)] mt-1">Your institution is set from your Canvas credentials</p>
          </div>
          <div>
            <label className="block text-sm text-[var(--secondary-color)] mb-1">Phone Number</label>
            <input
              type="tel"
              value={settings.profile.phoneNumber || 'Not provided'}
              disabled
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--muted)] text-[var(--secondary-color)] cursor-not-allowed"
            />
            <p className="text-xs text-[var(--text-secondary)] mt-1">Your phone number is used for login and account security</p>
          </div>
          {!settings.profile.phoneNumber && (
            <div>
              <label className="block text-sm text-[var(--secondary-color)] mb-1">
                Email Address (Grandfathered account)
              </label>
              <input
                type="email"
                value={settings.profile.emailAddress || user?.email || ''}
                onChange={(e) => {
                  updateProfile({ emailAddress: e.target.value });
                  markAsUnsaved();
                }}
                placeholder="Enter your email address"
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--input-bg)] text-[var(--primary-color)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              />
              <p className="text-xs text-[var(--text-secondary)] mt-1">Email is used for login (grandfathered account)</p>
            </div>
          )}
        </div>
      </div>

      {/* Google Account Section */}
      {(user as AuthContextType['user'] & { providerData?: Array<{ providerId: string }> })?.providerData?.some((provider) => provider.providerId === 'google.com') && (
        <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
          <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Google Account</h3>
          <div className="bg-[var(--input-bg)] border border-[var(--border)] rounded-lg p-4">
            <div className="flex items-center space-x-3">
              {(user as AuthContextType['user'] & { photoURL?: string })?.photoURL && (
                <Image
                  src={(user as AuthContextType['user'] & { photoURL?: string }).photoURL || ''}
                  alt="Google profile"
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-full object-cover"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <p className="text-sm font-medium text-[var(--primary-color)]">
                    Connected to Google Account
                  </p>
                </div>
                <p className="text-sm text-[var(--secondary-color)]">
                  {user?.email} • {user?.displayName || 'No display name'}
                </p>
              </div>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-2">
              Your account is linked with Google, enabling seamless access to Google Drive and other Google services.
            </p>
          </div>
        </div>
      )}

      {/* Google Calendar Integration Section */}
      <GoogleCalendarSettings />

      {/* Account Configuration Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Account Configuration</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-[var(--secondary-color)] mb-1">Canvas API Key</label>
            <input
              type="password"
              value={settings.profile.canvasApiKey || ''}
              onChange={(e) => handleCanvasApiKeyChange(e.target.value)}
              placeholder="Enter your Canvas API key"
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--input-bg)] text-[var(--primary-color)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
            />
            <p className="text-xs text-[var(--text-secondary)] mt-1">Your Canvas API key for accessing course data</p>
          </div>
          <div>
            <label className="block text-sm text-[var(--secondary-color)] mb-1">Google Parent Folder ID</label>
            <input
              type="text"
              value={settings.profile.googleParentFolder || ''}
              onChange={(e) => {
                updateProfile({ googleParentFolder: e.target.value });
                markAsUnsaved();
              }}
              placeholder="Enter Google Drive parent folder ID"
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg text-sm bg-[var(--input-bg)] text-[var(--primary-color)] focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
            />
            <p className="text-xs text-[var(--text-secondary)] mt-1">The Google Drive folder where your documents will be organized</p>
          </div>
        </div>
      </div>

      {/* Account Actions Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Account Actions</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setIsFeedbackModalOpen(true)}
            className="course-action-primary flex items-center gap-2 px-4 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
          >
            <Bug className="w-4 h-4" />
            Report Bug
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
        </div>
      </div>

      {/* What's New Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        {/* Collapsible Header */}
        <button
          type="button"
          onClick={() => setIsWhatsNewExpanded(!isWhatsNewExpanded)}
          className="w-full flex items-center justify-between cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)]">
              What&apos;s New
            </h3>
            <span className="text-xs text-[var(--secondary-color)]">
              v{getLatestPatchNotes().version}
            </span>
          </div>
          {isWhatsNewExpanded ? (
            <ChevronDown className="w-5 h-5 text-[var(--secondary-color)] group-hover:text-[var(--primary-color)] transition-colors" />
          ) : (
            <ChevronRight className="w-5 h-5 text-[var(--secondary-color)] group-hover:text-[var(--primary-color)] transition-colors" />
          )}
        </button>

        {/* Collapsible Content */}
        {isWhatsNewExpanded && (
          <div className="mt-4 space-y-4">
            {/* New Features */}
            {getLatestPatchNotes().features.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">New Features</h4>
                <ul className="space-y-1 text-sm text-[var(--secondary-color)]">
                  {getLatestPatchNotes().features.map((feature, index) => (
                    <li key={index} className="flex gap-2">
                      <span>•</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Improvements */}
            {getLatestPatchNotes().improvements.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">Improvements</h4>
                <ul className="space-y-1 text-sm text-[var(--secondary-color)]">
                  {getLatestPatchNotes().improvements.map((improvement, index) => (
                    <li key={index} className="flex gap-2">
                      <span>•</span>
                      <span>{improvement}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Bug Fixes */}
            {getLatestPatchNotes().bugFixes.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-[var(--primary-color)] mb-2">Bug Fixes</h4>
                <ul className="space-y-1 text-sm text-[var(--secondary-color)]">
                  {getLatestPatchNotes().bugFixes.map((fix, index) => (
                    <li key={index} className="flex gap-2">
                      <span>•</span>
                      <span>{fix}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const renderSubscriptionTab = () => {
    const PLAN_FEATURES = {
      glide: {
        tokens: 20,
        ...getSubscriptionPrice('glide', billingInterval === 'month' ? 'monthly' : 'annual'),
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
        ...getSubscriptionPrice('pro', billingInterval === 'month' ? 'monthly' : 'annual'),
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
        ...getSubscriptionPrice('ultimate', billingInterval === 'month' ? 'monthly' : 'annual'),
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

    const handleUpgradePlan = async (plan: string, billingInterval: 'month' | 'year' = 'month') => {
      if (!user) return;

      try {
        setIsUpgrading(true);
        const result = await createSubscriptionCheckout(plan, billingInterval);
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
    const isActive = subscription?.status === 'active' || subscription?.status === 'trialing';

    return (
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-semibold text-[var(--primary-color)]">Subscription</h2>
          <p className="text-sm text-[var(--secondary-color)] mt-1">Manage your plan and token usage</p>
        </div>

        {/* Success Banner */}
        {checkoutSuccess && (
          <div className="rounded-lg bg-green-50 border border-green-200 p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-green-900">
                  {checkoutSuccess === 'subscription' ? 'Subscription Updated!' : 'Tokens Purchased!'}
                </h3>
                <p className="text-sm text-green-700 mt-1">
                  {checkoutSuccess === 'subscription'
                    ? 'Your subscription has been successfully updated. Your new plan will be active shortly.'
                    : 'Your tokens have been added to your account and are ready to use.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Scheduled Change Card */}
        {subscription?.scheduledChange && (
          <ScheduledChangeCard
            scheduledChange={subscription.scheduledChange}
            onCancel={async () => {
              await cancelScheduledChange();
              await refreshSubscription();
            }}
          />
        )}

        {/* Current Plan Hero Card */}
        {subscriptionLoading ? (
          <div className="animate-pulse h-32 bg-[var(--muted)] rounded-2xl"></div>
        ) : isActive && currentPlan ? (
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-[var(--secondary-color)]">Current Plan</span>
                  {subscription.status === 'trialing' && (
                    <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium rounded-full">Trial</span>
                  )}
                </div>
                <h3 className="text-3xl font-semibold text-[var(--primary-color)] capitalize mb-1">{currentPlan}</h3>
                <p className="text-sm text-[var(--secondary-color)]">
                  {PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES]?.tokens} tokens per month
                </p>
              </div>
              <div className="text-right">
                {(() => {
                  const planPricing = PLAN_FEATURES[currentPlan as keyof typeof PLAN_FEATURES];
                  return planPricing?.onSale ? (
                    <div>
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-3xl font-semibold text-[var(--primary-color)]">${formatPrice(planPricing.salePrice)}</span>
                        <span className="text-xl text-[var(--secondary-color)] line-through">${planPricing.basePrice}</span>
                      </div>
                      <div className="text-sm text-[var(--secondary-color)]">per {billingInterval === 'year' ? 'year' : 'month'}</div>
                      <div className="text-xs text-green-600 dark:text-green-400 font-medium">{planPricing.discountPercent}% off!</div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-3xl font-semibold text-[var(--primary-color)]">
                        ${planPricing?.basePrice}
                      </div>
                      <div className="text-sm text-[var(--secondary-color)]">per {billingInterval === 'year' ? 'year' : 'month'}</div>
                    </div>
                  );
                })()}
              </div>
            </div>
            {subscription.currentPeriodEnd && (
              <div className="mt-4 pt-4 border-t border-[var(--border)]">
                <p className="text-xs text-[var(--secondary-color)]">
                  {subscription.cancelAtPeriodEnd ? 'Cancels' : 'Renews'} {subscription.currentPeriodEnd instanceof Date ? subscription.currentPeriodEnd.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Unknown'}
                </p>
              </div>
            )}
            {/* Change Plan Button */}
            {!subscription.cancelAtPeriodEnd && (
              <div className="mt-4 pt-4 border-t border-[var(--border)]">
                <button
                  onClick={() => setShowChangePlanModal(true)}
                  className="w-full py-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  Change Plan
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-[var(--muted)] flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-[var(--secondary-color)]" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--primary-color)]">No active subscription</h3>
                <p className="text-sm text-[var(--secondary-color)]">Choose a plan below to get started</p>
              </div>
            </div>
          </div>
        )}

        {/* Token Balance Cards */}
        {tokensLoading ? (
          <div className="animate-pulse h-24 bg-[var(--muted)] rounded-2xl"></div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-5">
              <div className="text-sm text-[var(--secondary-color)] mb-1">Monthly</div>
              <div className="text-3xl font-semibold text-[var(--primary-color)]">{balance?.monthlyBalance || 0}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Resets monthly</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-5">
              <div className="text-sm text-[var(--secondary-color)] mb-1">Add-on</div>
              <div className="text-3xl font-semibold text-[var(--primary-color)]">{balance?.addonBalance || 0}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Never expires</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-5">
              <div className="text-sm text-[var(--secondary-color)] mb-1">Total</div>
              <div className="text-3xl font-semibold text-[var(--primary-color)]">{totalAvailable || 0}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Available now</div>
            </div>
          </div>
        )}

        {/* Billing Interval Toggle - Only show when no active subscription */}
        {!isActive && (
          <div className="flex justify-center">
            <div className="inline-flex rounded-xl border border-[var(--border)] p-1.5 bg-[var(--input-bg)]">
              <button
                onClick={() => setBillingInterval('month')}
                className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  billingInterval === 'month'
                    ? 'bg-[var(--glide-blue)] text-white shadow-md'
                    : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)]'
                }`}
              >
                Monthly
                {SALE_CONFIG.enabled && (
                  <span className="ml-2 text-xs bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full font-semibold">
                    {SALE_CONFIG.discountPercent}% OFF
                  </span>
                )}
              </button>
              <button
                onClick={() => setBillingInterval('year')}
                className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  billingInterval === 'year'
                    ? 'bg-[var(--glide-blue)] text-white shadow-md'
                    : 'text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--muted)]'
                }`}
              >
                Annual
                <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded-md font-semibold">Save 17%</span>
                {SALE_CONFIG.enabled && (
                  <span className="text-xs bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full font-semibold">
                    {SALE_CONFIG.discountPercent}% OFF
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Plans */}
        {!isActive && (
          <PlanSelection
            onSelectPlan={handleUpgradePlan}
            loading={isUpgrading}
            showTrialEndedMessage={subscription?.status === 'canceled' || (subscription?.trialEnd && new Date() > (subscription.trialEnd instanceof Date ? subscription.trialEnd : subscription.trialEnd.toDate()))}
          />
        )}

        {/* Token Packs */}
        <div>
          <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-1">Token Packs</h3>
          <p className="text-sm text-[var(--secondary-color)] mb-4">One-time purchases that never expire</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {TOKEN_PACKS.map((pack) => (
              <button
                key={pack.id}
                onClick={() => handlePurchaseTokens(pack.id)}
                disabled={purchasingTokens}
                className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 sm:p-5 hover:border-[var(--primary-color)] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-left"
              >
                <div className="text-sm font-medium text-[var(--primary-color)] mb-1">{pack.name}</div>
                {pack.onSale ? (
                  <div className="mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xl sm:text-2xl font-semibold text-[var(--primary-color)]">${formatPrice(pack.salePrice)}</span>
                      <span className="text-sm text-[var(--secondary-color)] line-through">${pack.basePrice}</span>
                    </div>
                    <div className="text-xs text-green-600 dark:text-green-400 font-medium">{pack.discountPercent}% off</div>
                  </div>
                ) : (
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--primary-color)] mb-1">${pack.basePrice}</div>
                )}
                <div className="text-xs text-[var(--secondary-color)]">{pack.tokens} tokens</div>
              </button>
            ))}
          </div>
        </div>

        {/* Management */}
        {isActive && subscription?.stripeSubscriptionId && (
          <div className="pt-6 border-t border-[var(--border)]">
            <div className="flex items-center gap-3">
              <button
                onClick={handleManageSubscription}
                className="px-4 py-2 text-sm font-medium text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer"
              >
                Manage billing
              </button>
              {!subscription?.cancelAtPeriodEnd && (
                <button
                  onClick={handleCancelSubscription}
                  disabled={isCanceling}
                  className="px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isCanceling ? 'Canceling...' : 'Cancel subscription'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Change Plan Modal */}
        {isActive && currentPlan && subscription?.stripePriceId && (
          <ChangePlanModal
            open={showChangePlanModal}
            onOpenChange={setShowChangePlanModal}
            currentPlan={currentPlan as 'glide' | 'pro' | 'ultimate'}
            currentBillingInterval={subscription.stripePriceId?.includes('annual') ? 'year' : 'month'}
            onPlanChanged={async () => {
              await refreshSubscription();
              await refreshBalance();
            }}
          />
        )}
      </div>
    );
  };

  const renderPreferencesTab = () => (
    <div className="space-y-6">
      <div className="flex items-center">
        <Settings className="w-6 h-6 text-[var(--primary-color)] mr-3" />
        <h2 className="text-xl font-semibold text-[var(--primary-color)]">Preferences</h2>
      </div>

      {/* Theme Preference Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Theme Preference</h3>
        <div className="space-y-3">
          <label className="flex items-center cursor-pointer">
            <input
              type="radio"
              name="theme"
              value="light"
              checked={settings.display.theme === 'light'}
              onChange={(e) => {
                if (e.target.checked) {
                  const newDisplay = { ...settings.display, theme: 'light' as const };
                  updateDisplay(newDisplay);
                  markAsUnsaved();
                }
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Light theme</span>
          </label>
          <label className="flex items-center cursor-pointer">
            <input
              type="radio"
              name="theme"
              value="dark"
              checked={settings.display.theme === 'dark'}
              onChange={(e) => {
                if (e.target.checked) {
                  const newDisplay = { ...settings.display, theme: 'dark' as const };
                  updateDisplay(newDisplay);
                  markAsUnsaved();
                }
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Dark theme</span>
          </label>
        </div>
        {/* Beta Notice for Dark Mode */}
        <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 flex-shrink-0">
              BETA
            </span>
            <p className="text-xs text-blue-700 dark:text-blue-300">
              Dark mode is currently in beta. Some UI elements may not be fully optimized yet. We&apos;re actively working on improvements!
            </p>
          </div>
        </div>
      </div>

      {/* Sidebar Configuration Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)]">Sidebar Configuration</h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleResetSidebar}
              className="flex items-center justify-center gap-2 px-4 py-2 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors cursor-pointer w-full sm:w-auto"
            >
              Reset to Default
            </button>
            <button
              type="button"
              onClick={() => setIsSidebarModalOpen(true)}
              className="course-action-primary flex items-center justify-center gap-2 px-4 py-2 text-sm bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer w-full sm:w-auto"
            >
              Customize Sidebar
            </button>
          </div>
        </div>

        <p className="text-sm text-[var(--secondary-color)] mb-6">
          Customize your sidebar layout by reordering navigation items and choosing which items appear in the main sidebar versus the &quot;More&quot; folder.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-base font-medium text-[var(--primary-color)] mb-3">Main Sidebar Items</h4>
            <div className="space-y-2">
              {preferences.mainItems.map((item, index) => (
                <div key={item.id} className="flex items-center gap-3 p-3 bg-[var(--input-bg)] rounded-lg border border-[var(--border)]">
                  <span className="text-sm text-[var(--secondary-color)] w-6">{index + 1}.</span>
                  <span className="text-sm font-medium text-[var(--primary-color)]">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-base font-medium text-[var(--primary-color)] mb-3">More Folder Items</h4>
            <div className="space-y-2">
              {preferences.moreItems.length > 0 ? (
                preferences.moreItems.map((item, index) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 bg-[var(--input-bg)] rounded-lg border border-[var(--border)]">
                    <span className="text-sm text-[var(--secondary-color)] w-6">{index + 1}.</span>
                    <span className="text-sm font-medium text-[var(--primary-color)]">{item.label}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-[var(--secondary-color)] italic">No items in More folder</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Display Settings Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Display Settings</h3>

        {/* Language & Region */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-3 flex items-center">
            <Globe className="w-4 h-4 mr-2" />
            Language & Region
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-[var(--secondary-color)] mb-2">Language</label>
              <select
                value={settings.display.language}
                onChange={(e) => {
                  const newDisplay = { ...settings.display, language: e.target.value as 'en-US' | 'es' | 'fr' };
                  updateDisplay(newDisplay);
                  markAsUnsaved();
                }}
                className="w-full px-3 py-2 border border-[var(--border)] bg-[var(--input-bg)] text-[var(--primary-color)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              >
                <option value="en-US">English (US)</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
              </select>
            </div>
            <div>
              <label className="flex items-center text-sm text-[var(--secondary-color)] mb-2">
                <Clock className="w-4 h-4 mr-1" />
                Timezone
              </label>
              <select
                value={settings.display.timezone}
                onChange={(e) => {
                  const newDisplay = { ...settings.display, timezone: e.target.value as 'ET' | 'CT' | 'MT' | 'PT' | 'auto' };
                  updateDisplay(newDisplay);
                  markAsUnsaved();
                }}
                className="w-full px-3 py-2 border border-[var(--border)] bg-[var(--input-bg)] text-[var(--primary-color)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
              >
                <option value="auto">Automatic (Browser Timezone)</option>
                <option value="ET">Eastern Time (ET)</option>
                <option value="CT">Central Time (CT)</option>
                <option value="MT">Mountain Time (MT)</option>
                <option value="PT">Pacific Time (PT)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Scrollbar Visibility */}
        <div>
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-3">Scrollbar Visibility</h4>
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.display.showScrollbar ?? false}
              onChange={(e) => {
                const newDisplay = { ...settings.display, showScrollbar: e.target.checked };
                updateDisplay(newDisplay);
                markAsUnsaved();
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Show scrollbars</span>
          </label>
          <p className="text-xs text-gray-500 ml-6 mt-1">
            Enable this option to display scrollbars throughout the application. By default, scrollbars are hidden for a cleaner interface.
          </p>
        </div>
      </div>

      {/* Academic Preferences Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Academic Preferences</h3>

        {/* GPA Calculation */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-3 flex items-center">
            <Calculator className="w-4 h-4 mr-2" />
            GPA Calculation
          </h4>
          <label className="block text-sm text-[var(--secondary-color)] mb-2">Calculation Method</label>
          <select
            value={settings.academic.gpaCalculation}
            onChange={(e) => {
              const newAcademic = { ...settings.academic, gpaCalculation: e.target.value as '4.0-standard' | '4.0-weighted' | '100-point' };
              updateAcademic(newAcademic);
              markAsUnsaved();
            }}
            className="w-full md:w-64 px-3 py-2 border border-[var(--border)] bg-[var(--input-bg)] text-[var(--primary-color)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
          >
            <option value="4.0-standard">4.0 Scale (Standard)</option>
            <option value="4.0-weighted">4.0 Scale (Weighted)</option>
            <option value="100-point">100-Point Scale</option>
          </select>
        </div>

        {/* Grade Display Format */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-3">Grade Display Format</h4>
          <div className="space-y-3">
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="gradeFormat"
                value="letter"
                checked={settings.academic.gradeDisplayFormat === 'letter'}
                onChange={(e) => {
                  if (e.target.checked) {
                    const newAcademic = { ...settings.academic, gradeDisplayFormat: 'letter' as const };
                    updateAcademic(newAcademic);
                    markAsUnsaved();
                  }
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Letter grades (A, B, C, D, F)</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="gradeFormat"
                value="percentage"
                checked={settings.academic.gradeDisplayFormat === 'percentage'}
                onChange={(e) => {
                  if (e.target.checked) {
                    const newAcademic = { ...settings.academic, gradeDisplayFormat: 'percentage' as const };
                    updateAcademic(newAcademic);
                    markAsUnsaved();
                  }
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Percentage (0-100%)</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="gradeFormat"
                value="points"
                checked={settings.academic.gradeDisplayFormat === 'points'}
                onChange={(e) => {
                  if (e.target.checked) {
                    const newAcademic = { ...settings.academic, gradeDisplayFormat: 'points' as const };
                    updateAcademic(newAcademic);
                    markAsUnsaved();
                  }
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Point values (4.0, 3.0, etc.)</span>
            </label>
          </div>
        </div>

        {/* Assignment Preferences */}
        <div>
          <h4 className="text-sm font-medium text-[var(--primary-color)] mb-3">Assignment Preferences</h4>
          <div className="space-y-3">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.academic.assignmentPreferences.showCompleted}
                onChange={(e) => {
                  const newAcademic = {
                    ...settings.academic,
                    assignmentPreferences: {
                      ...settings.academic.assignmentPreferences,
                      showCompleted: e.target.checked
                    }
                  };
                  updateAcademic(newAcademic);
                  markAsUnsaved();
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Show completed assignments</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.academic.assignmentPreferences.groupByCourse}
                onChange={(e) => {
                  const newAcademic = {
                    ...settings.academic,
                    assignmentPreferences: {
                      ...settings.academic.assignmentPreferences,
                      groupByCourse: e.target.checked
                    }
                  };
                  updateAcademic(newAcademic);
                  markAsUnsaved();
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Group assignments by course</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.academic.assignmentPreferences.highlightOverdue}
                onChange={(e) => {
                  const newAcademic = {
                    ...settings.academic,
                    assignmentPreferences: {
                      ...settings.academic.assignmentPreferences,
                      highlightOverdue: e.target.checked
                    }
                  };
                  updateAcademic(newAcademic);
                  markAsUnsaved();
                }}
                className="mr-3 text-[var(--glide-blue)]"
              />
              <span className="text-sm text-[var(--secondary-color)]">Highlight overdue assignments</span>
            </label>
          </div>
        </div>
      </div>

      {/* Email Preferences Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Email Preferences</h3>
        <div className="space-y-3">
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.emailPreferences.assignmentReminders}
              onChange={(e) => {
                updateEmailPreferences({ assignmentReminders: e.target.checked });
                markAsUnsaved();
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Receive assignment reminders</span>
          </label>
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.emailPreferences.gradeNotifications}
              onChange={(e) => {
                updateEmailPreferences({ gradeNotifications: e.target.checked });
                markAsUnsaved();
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Receive grade notifications</span>
          </label>
        </div>
      </div>
    </div>
  );

  const renderPrivacyTab = () => (
    <div className="space-y-6">
      <div className="flex items-center">
        <Shield className="w-6 h-6 text-[var(--primary-color)] mr-3" />
        <h2 className="text-xl font-semibold text-[var(--primary-color)]">Privacy Settings</h2>
      </div>

      {/* Data Visibility Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4 flex items-center">
          <Eye className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
          Data Visibility
        </h3>
        <div className="space-y-3">
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.privacy.allowAnalytics}
              onChange={(e) => {
                const newPrivacy = { ...settings.privacy, allowAnalytics: e.target.checked };
                updatePrivacy(newPrivacy);
                markAsUnsaved();
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Allow analytics to improve the service</span>
          </label>
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.privacy.shareUsageData}
              onChange={(e) => {
                const newPrivacy = { ...settings.privacy, shareUsageData: e.target.checked };
                updatePrivacy(newPrivacy);
                markAsUnsaved();
              }}
              className="mr-3 text-[var(--glide-blue)]"
            />
            <span className="text-sm text-[var(--secondary-color)]">Share usage data for feature development</span>
          </label>
        </div>
      </div>

      {/* Legal Documents Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Legal Documents</h3>
        <div className="space-y-2">
          <a
            href="/terms-of-service"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center text-sm text-[var(--glide-blue)] hover:text-[var(--glide-blue-50)] transition-colors"
          >
            Terms of Service
            <ExternalLink className="w-3 h-3 ml-1" />
          </a>
          <a
            href="/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center text-sm text-[var(--glide-blue)] hover:text-[var(--glide-blue-50)] transition-colors"
          >
            Privacy Policy
            <ExternalLink className="w-3 h-3 ml-1" />
          </a>
          <a
            href="/cookies-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center text-sm text-[var(--glide-blue)] hover:text-[var(--glide-blue-50)] transition-colors"
          >
            Cookies Policy
            <ExternalLink className="w-3 h-3 ml-1" />
          </a>
        </div>
      </div>

      {/* Data Management Section */}
      <div className="bg-[var(--card-bg)] rounded-lg p-6 border border-[var(--border)]">
        <h3 className="text-base sm:text-lg font-medium text-[var(--primary-color)] mb-4">Data Management</h3>
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={isDeleting}
            className="text-sm text-red-600 hover:text-red-700 underline cursor-pointer disabled:text-gray-400 disabled:cursor-not-allowed"
          >
            {isDeleting ? 'Deleting account...' : 'Delete my account'}
          </button>
          <p className="text-xs text-gray-500 mt-1">
            ⚠️ This action is permanent and cannot be undone. All your data will be permanently deleted.
          </p>
        </div>
      </div>
    </div>
  );

  if (sidebarLoading || settingsLoading) {
    return (
      <>
        {/* Mobile Header - Only visible on mobile */}
        <div className="lg:hidden">
          <Header title="Settings" />
          <Breadcrumb />
        </div>

        <div className="min-h-screen bg-[var(--light-grey)] p-3 sm:p-6">
          <div className="max-w-4xl mx-auto">
            <div className="animate-pulse">
              <div className="hidden lg:block h-6 sm:h-8 bg-[var(--muted)] rounded w-1/3 sm:w-1/4 mb-4 sm:mb-6"></div>
              <div className="bg-[var(--card-bg)] rounded-lg shadow-sm border border-[var(--border)] p-3 sm:p-6">
                <div className="h-5 sm:h-6 bg-[var(--muted)] rounded w-1/2 sm:w-1/3 mb-4"></div>
                <div className="space-y-3">
                  <div className="h-3 sm:h-4 bg-[var(--muted)] rounded w-3/4"></div>
                  <div className="h-3 sm:h-4 bg-[var(--muted)] rounded w-1/2"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Error display component
  const ErrorBanner = ({ error, onDismiss }: { error: string; onDismiss: () => void }) => (
    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-red-400 hover:text-red-600"
        >
          <span className="sr-only">Dismiss</span>
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header - Only visible on mobile */}
      <div className="lg:hidden">
        <Header title="Settings" />
        <Breadcrumb />
      </div>

      <div className="min-h-screen bg-[var(--light-grey)] p-3 sm:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Page Header - Hidden on mobile since we have the Header component */}
          <div className="hidden lg:flex items-center mb-4 sm:mb-6">
            <Settings className="w-6 h-6 sm:w-8 sm:h-8 text-[var(--primary-color)] mr-2 sm:mr-3" />
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--primary-color)]">Settings</h1>
          </div>

        {/* Error Messages */}
        {sidebarError && (
          <ErrorBanner
            error={`Sidebar Settings: ${sidebarError}`}
            onDismiss={() => {/* Sidebar error handling is managed by context */}}
          />
        )}
        {settingsError && (
          <ErrorBanner
            error={`User Settings: ${settingsError}`}
            onDismiss={() => {/* Settings error handling is managed by context */}}
          />
        )}

        {/* Tabbed Interface */}
        <div className="bg-[var(--card-bg)] rounded-lg shadow-sm border border-[var(--border)] overflow-hidden">
          {/* Tab Navigation */}
          <div className="border-b border-[var(--border)] overflow-x-auto">
            <nav className="flex space-x-4 sm:space-x-8 px-3 sm:px-6 min-w-max" aria-label="Settings tabs">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 sm:gap-2 py-3 sm:py-4 px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'border-[var(--glide-blue)] text-[var(--glide-blue)]'
                        : 'border-transparent text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-3 sm:p-6">{renderTabContent()}</div>

          {/* Save Button - Only show for tabs with settings */}
          {activeTab !== 'subscription' && activeTab !== 'referral' && (
            <div className="border-t border-[var(--border)] px-3 sm:px-6 py-3 sm:py-4 bg-[var(--input-bg)]">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
                <div className="flex items-center text-xs sm:text-sm text-[var(--secondary-color)]">
                  {hasUnsavedChanges && (
                    <div className="flex items-center">
                      <div className="w-2 h-2 bg-orange-400 rounded-full mr-2"></div>
                      <span>You have unsaved changes</span>
                    </div>
                  )}
                  {!hasUnsavedChanges && (
                    <div className="flex items-center">
                      <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                      <span>All changes saved</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    onClick={() => {
                      // Reset to last saved state
                      window.location.reload();
                    }}
                    disabled={!hasUnsavedChanges}
                    className="px-3 sm:px-4 py-2 text-xs sm:text-sm text-[var(--secondary-color)] hover:text-[var(--primary-color)] disabled:text-[var(--text-secondary)] disabled:cursor-not-allowed"
                  >
                    Discard
                  </button>
                  <button
                    onClick={() => handleSaveSettings()}
                    disabled={!hasUnsavedChanges || isSaving}
                    className="course-action-primary px-4 sm:px-6 py-2 bg-[var(--glide-blue)] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-blue-600 disabled:bg-[var(--muted)] disabled:text-[var(--text-secondary)] disabled:cursor-not-allowed flex items-center"
                  >
                    {isSaving ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Saving...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        </div>

        {/* Sidebar Settings Modal */}
        <SidebarSettingsModal
          open={isSidebarModalOpen}
          onOpenChange={setIsSidebarModalOpen}
          preferences={preferences}
          onSave={handleSaveSidebarSettings}
        />

        {/* Feedback Modal */}
        <FeedbackModal
          open={isFeedbackModalOpen}
          onOpenChange={setIsFeedbackModalOpen}
        />
      </div>
    </>
  );
}
