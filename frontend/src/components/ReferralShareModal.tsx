'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Copy, Mail, Check, Gift } from 'lucide-react';
import { FaXTwitter, FaWhatsapp, FaFacebookF, FaLinkedin, FaInstagram, FaTelegram } from 'react-icons/fa6';

interface ReferralShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referralCode: string | null;
  referralLink: string;
}

export function ReferralShareModal({
  open,
  onOpenChange,
  referralCode,
  referralLink,
}: ReferralShareModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleShare = (method: 'email' | 'twitter' | 'whatsapp' | 'facebook' | 'linkedin' | 'instagram' | 'telegram') => {
    switch (method) {
      case 'email':
        const emailSubject = encodeURIComponent('Join Glide Study and Get Free Tokens!');
        const emailBody = encodeURIComponent(
          `Hey! I've been using Glide Study for my classes and it's amazing. Sign up with my referral link and we both get $5 worth of AI tokens!\n\n${referralLink}`
        );
        window.open(`mailto:?subject=${emailSubject}&body=${emailBody}`, '_blank');
        break;

      case 'twitter':
        const twitterText = encodeURIComponent(
          `Just joined @GlideStudy - the best AI study platform for students! Get $5 worth of free tokens when you sign up with my link:`
        );
        window.open(
          `https://twitter.com/intent/tweet?text=${twitterText}&url=${encodeURIComponent(referralLink)}`,
          '_blank'
        );
        break;

      case 'whatsapp':
        const whatsappText = encodeURIComponent(
          `Hey! Check out Glide Study - it's an AI-powered study platform that's been super helpful. Sign up with my link and we both get $5 worth of free tokens: ${referralLink}`
        );
        window.open(`https://wa.me/?text=${whatsappText}`, '_blank');
        break;

      case 'facebook':
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralLink)}`,
          '_blank'
        );
        break;

      case 'linkedin':
        const linkedinTitle = encodeURIComponent('Join Glide Study - AI-Powered Learning Platform');
        const linkedinSummary = encodeURIComponent(
          'I\'ve been using Glide Study for my classes and it\'s amazing! Sign up with my link and we both get $5 worth of free AI tokens.'
        );
        window.open(
          `https://www.linkedin.com/shareArticle?mini=true&url=${encodeURIComponent(referralLink)}&title=${linkedinTitle}&summary=${linkedinSummary}`,
          '_blank'
        );
        break;

      case 'instagram':
        // Instagram doesn't have direct sharing API, copy to clipboard instead
        navigator.clipboard.writeText(referralLink);
        alert('Link copied! Paste it in your Instagram bio or story.');
        break;

      case 'telegram':
        const telegramText = encodeURIComponent(
          `Hey! Check out Glide Study - it's an AI-powered study platform that's been super helpful. Sign up with my link and we both get $5 worth of free tokens: ${referralLink}`
        );
        window.open(`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${telegramText}`, '_blank');
        break;
    }
  };

  const handleClose = () => {
    setCopied(false);
    onOpenChange(false);
  };

  if (!open) return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white dark:bg-[var(--card)] rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto relative border border-gray-100 dark:border-[var(--border)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white dark:bg-[var(--card)] p-6 border-b border-gray-200 dark:border-[var(--border)] rounded-t-3xl">
            <button
              onClick={handleClose}
              className="absolute right-6 top-6 text-gray-400 dark:text-[var(--text-secondary)] hover:text-gray-600 dark:hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-[var(--glide-blue)] rounded-2xl">
                <Gift className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-[var(--text-primary)]">Refer & Get Tokens</h2>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Referral Code Display */}
            <div className="text-center space-y-2">
              <p className="text-sm text-gray-600 dark:text-[var(--text-secondary)] font-medium">Your Referral Code</p>
              <div className="inline-flex items-center gap-2 px-6 py-3 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border-2 border-blue-200 dark:border-blue-800">
                <span className="text-3xl font-bold text-blue-600 dark:text-blue-300">
                  {referralCode || 'Loading...'}
                </span>
              </div>
            </div>

            {/* How it works */}
            <div className="bg-gray-50 dark:bg-[var(--muted)] rounded-2xl p-4 space-y-2 border border-transparent dark:border-[var(--border)]">
              <p className="font-semibold text-gray-900 dark:text-[var(--text-primary)] text-sm">How it works:</p>
              <ul className="space-y-1 text-sm text-gray-600 dark:text-[var(--text-secondary)]">
                <li className="flex items-center gap-2">
                  <span className="text-blue-600 dark:text-blue-300">✓</span>
                  <span>Share your referral link with friends</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-blue-600 dark:text-blue-300">✓</span>
                  <span>They sign up and get $5 worth of bonus tokens</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-blue-600 dark:text-blue-300">✓</span>
                  <span>You get $5 worth of tokens immediately!</span>
                </li>
              </ul>
            </div>

            {/* Referral Link */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)]">Share your link</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={referralLink}
                  readOnly
                  className="flex-1 px-4 py-3 bg-gray-50 dark:bg-[var(--input)] border border-gray-200 dark:border-[var(--border)] rounded-xl text-sm text-gray-600 dark:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-[var(--glide-blue)]"
                />
                <button
                  onClick={handleCopy}
                  className="px-6 py-3 bg-[var(--glide-blue)] text-white rounded-xl hover:bg-[var(--blue-accent-hover)] transition-all flex items-center gap-2 font-medium shadow-sm hover:shadow-md cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Share Buttons */}
            <div className="mt-6">
              <label className="text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)]">Or share via</label>
              <div className="flex items-center justify-center gap-2 sm:gap-4 flex-wrap mt-3">
                <button
                  onClick={() => handleShare('email')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share via Email"
                >
                  <Mail className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#4285F4] transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('twitter')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on X"
                >
                  <FaXTwitter className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-black dark:group-hover:text-white transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('whatsapp')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on WhatsApp"
                >
                  <FaWhatsapp className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#25D366] transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('facebook')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on Facebook"
                >
                  <FaFacebookF className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#1877F2] transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('linkedin')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on LinkedIn"
                >
                  <FaLinkedin className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#0A66C2] transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('instagram')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on Instagram"
                >
                  <FaInstagram className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#E4405F] transition-colors" />
                </button>

                <button
                  onClick={() => handleShare('telegram')}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[var(--muted)] transition-all cursor-pointer group"
                  title="Share on Telegram"
                >
                  <FaTelegram className="w-5 h-5 text-gray-600 dark:text-[var(--text-secondary)] group-hover:text-[#0088cc] transition-colors" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
