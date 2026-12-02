'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Settings,
  Gift,
  X,
  Mic,
  ListTodo,
  Megaphone,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReferralShareModal } from './ReferralShareModal';
import { useReferral } from '@/hooks/useReferral';
import { useAuth } from '@/context/AuthContext';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MenuItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  isActive?: boolean;
  onClick: () => void;
}

const MenuItem = ({ href, icon, label, isActive, onClick }: MenuItemProps) => (
  <Link
    href={href}
    onClick={onClick}
    className={cn(
      "flex items-center justify-between px-4 py-3.5 rounded-xl transition-all duration-150 active:scale-[0.98]",
      isActive
        ? "bg-[var(--glide-blue)] text-white"
        : "text-[var(--text-primary)] active:bg-[var(--muted)]"
    )}
  >
    <div className="flex items-center gap-3">
      <span className="w-5 h-5 flex items-center justify-center">{icon}</span>
      <span className="text-[15px] font-medium">{label}</span>
    </div>
    <ChevronRight className={cn(
      "w-4 h-4",
      isActive ? "text-white/70" : "text-[var(--text-tertiary)]"
    )} />
  </Link>
);

export function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const pathname = usePathname();
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const { user } = useAuth() as { user: { uid: string } | null };
  const { referralCode } = useReferral(user?.uid || null);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      const timer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const isActivePath = (path: string) =>
    pathname === path || pathname.startsWith(path + '/');

  if (!isOpen && !isVisible) {
    return (
      <ReferralShareModal
        open={isReferralModalOpen}
        onOpenChange={setIsReferralModalOpen}
        referralCode={referralCode}
        referralLink={referralCode ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register?ref=${referralCode}` : ''}
      />
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          "fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] lg:hidden transition-opacity duration-300",
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />

      {/* Slide-up panel */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-[70] lg:hidden transition-transform duration-300 ease-out",
          isOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="bg-[var(--card)] rounded-t-2xl shadow-2xl max-h-[85vh] overflow-hidden">
          {/* Handle bar */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 bg-[var(--muted)] rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)]">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">More</h2>
            <button
              onClick={onClose}
              className="p-2 -mr-2 rounded-full active:bg-[var(--muted)] transition-colors"
              aria-label="Close menu"
            >
              <X className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
          </div>

          {/* Menu items */}
          <div className="px-3 py-4 space-y-1 overflow-y-auto max-h-[60vh]">
            <MenuItem
              href="/study-center"
              icon={<BookOpen className="w-5 h-5" />}
              label="Study Center"
              isActive={isActivePath('/study-center')}
              onClick={onClose}
            />

            <MenuItem
              href="/study-center/lecture-summarizer"
              icon={<Mic className="w-5 h-5" />}
              label="Lecture Summarizer"
              isActive={pathname === '/study-center/lecture-summarizer'}
              onClick={onClose}
            />

            <MenuItem
              href="/todo"
              icon={<ListTodo className="w-5 h-5" />}
              label="Planning"
              isActive={isActivePath('/todo')}
              onClick={onClose}
            />

            <MenuItem
              href="/announcements"
              icon={<Megaphone className="w-5 h-5" />}
              label="Announcements"
              isActive={isActivePath('/announcements')}
              onClick={onClose}
            />

            <div className="h-px bg-[var(--border)] my-3 mx-2" />

            <MenuItem
              href="/settings"
              icon={<Settings className="w-5 h-5" />}
              label="Settings"
              isActive={isActivePath('/settings')}
              onClick={onClose}
            />

            {/* Referral button */}
            <button
              type="button"
              onClick={() => {
                setIsReferralModalOpen(true);
                onClose();
              }}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-[var(--text-primary)] active:bg-[var(--muted)] transition-all duration-150 active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 flex items-center justify-center">
                  <Gift className="w-5 h-5" />
                </span>
                <span className="text-[15px] font-medium">Refer a Friend</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
            </button>
          </div>

          {/* Safe area padding for devices with home indicator */}
          <div className="h-safe-area-bottom" />
        </div>
      </div>

      {/* Referral Modal */}
      <ReferralShareModal
        open={isReferralModalOpen}
        onOpenChange={setIsReferralModalOpen}
        referralCode={referralCode}
        referralLink={referralCode ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register?ref=${referralCode}` : ''}
      />
    </>
  );
}
