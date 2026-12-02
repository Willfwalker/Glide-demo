'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { UserIcon, MessageSquare } from 'lucide-react';
import { AssignmentsDueTodayBadge } from './AssignmentsDueTodayBadge';
import { SimpleTokenCounter } from './SimpleTokenCounter';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { isDevelopment } from '@/utils/environment';
import ThemeToggle from '@/components/ThemeToggle';
import { getUnreadCount } from '@/services/canvasMessagesService';

interface HeaderProps {
  title?: string;
}

export function Header({ title = 'Dashboard' }: HeaderProps) {
  const router = useRouter();
  const { user } = useTypedAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  // Update browser tab title when the page title changes
  useEffect(() => {
    document.title = title ? `${title} | Glide` : 'Glide';
  }, [title]);

  // Poll for unread message count
  const fetchUnread = useCallback(async () => {
    try {
      const count = await getUnreadCount();
      setUnreadCount(count);
    } catch {
      // silently ignore - user may not have Canvas credentials
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchUnread();
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [fetchUnread]);

  const triggerCommandMenu = () => {
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      metaKey: true,
      bubbles: true
    });
    document.dispatchEvent(event);
  };

  // const triggerLearningAssistant = () => {
  //   const event = new Event('toggleLearningAssistant');
  //   window.dispatchEvent(event);
  // };

  return (
    <header className="sticky top-0 z-50 bg-[var(--white-grey)] border-b border-[var(--nav-border)] w-full">
      <div className="flex items-center h-16 px-4 lg:px-6">
        {/* Left Section - Title and Badge */}
        <div className="flex items-center space-x-4 flex-1 min-w-0">
          <h1 className="text-base sm:text-xl font-bold tracking-tight text-[var(--text-primary)] truncate" title={title}>
            {title}
          </h1>
          <div className="hidden lg:block flex-shrink-0">
            <AssignmentsDueTodayBadge />
          </div>
        </div>

        {/* Right Section - User Controls */}
        <div className="flex items-center space-x-2 sm:space-x-4">
          {/* Search - Hidden on mobile */}
          <button
            type="button"
            onClick={triggerCommandMenu}
            className="hidden sm:inline-flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-3 py-2 rounded-md bg-[var(--white-grey)] cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span>Search...</span>
            <kbd className="ml-2 inline-flex h-5 select-none items-center gap-1 rounded border bg-[var(--white-grey)] px-1.5 font-mono text-xs">
              <span className="text-xs">⌘</span>K
            </kbd>
          </button>

          {isDevelopment() && <ThemeToggle />}

          <SimpleTokenCounter />

          {/* Messages */}
          <button
            type="button"
            onClick={() => router.push('/messages')}
            className="relative flex items-center justify-center h-8 w-8 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
            aria-label="Messages"
          >
            <MessageSquare className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[var(--glide-blue)] rounded-full">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* User Profile */}
          <button
            type="button"
            onClick={() => router.push('/settings')}
            className="flex items-center justify-center h-8 w-8 rounded-full bg-[var(--glide-blue)] text-white hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer overflow-hidden"
            aria-label="User profile settings"
          >
            {user?.photoURL ? (
              <Image
                src={user.photoURL}
                alt={user.displayName || user.email || 'User profile'}
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <UserIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
