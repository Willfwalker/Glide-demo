'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Briefcase,
  CheckCircle,
  Calendar,
  Settings,
  GraduationCap,
  ChevronDown,
  ChevronRight,
  Gift,
  Activity,
  Mic,
  ClipboardList
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSidebarPreferences } from '@/hooks/useSidebarPreferences';
import { ReferralShareModal } from './ReferralShareModal';
import { useReferral } from '@/hooks/useReferral';
import { useAuth } from '@/context/AuthContext';

interface SidebarItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  isActive?: boolean;
}

interface CollapsibleSidebarItemProps {
  icon: React.ReactNode;
  label: string;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  hasActiveChild?: boolean;
}

const SidebarItem = ({ href, icon, label, isActive }: SidebarItemProps) => {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors",
        isActive
          ? "bg-[var(--light-grey)] text-[var(--primary-color)] font-medium"
          : "text-[var(--secondary-color)] hover:bg-[var(--light-grey)] hover:text-[var(--primary-color)]"
      )}
    >
      <span className="w-6 h-6 flex items-center justify-center">{icon}</span>
      <span>{label}</span>
    </Link>
  );
};

const CollapsibleSidebarItem = ({
  label,
  isExpanded,
  onToggle,
  children,
  hasActiveChild
}: Omit<CollapsibleSidebarItemProps, 'icon'>) => {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors",
          hasActiveChild
            ? "bg-[var(--light-grey)] text-[var(--primary-color)] font-medium"
            : "text-[var(--secondary-color)] hover:bg-[var(--light-grey)] hover:text-[var(--primary-color)]"
        )}
      >
        <span className="w-6 h-6 flex items-center justify-center">
          {isExpanded ? (
            <ChevronDown className="w-5 h-5" />
          ) : (
            <ChevronRight className="w-5 h-5" />
          )}
        </span>
        <span className="flex-1 text-left">{label}</span>
      </button>
      {isExpanded && (
        <div className="ml-6 mt-1 space-y-1">
          {children}
        </div>
      )}
    </div>
  );
};

export function Sidebar() {
  const pathname = usePathname();
  const [isMoreExpanded, setIsMoreExpanded] = useState(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const { preferences, loading } = useSidebarPreferences();
  const { user } = useAuth() as { user: { uid: string } | null };
  const { referralCode } = useReferral(user?.uid || null);

  // Icon mapping for dynamic rendering
  const iconMap = {
    LayoutDashboard: <LayoutDashboard className="w-5 h-5" />,
    BookOpen: <BookOpen className="w-5 h-5" />,
    Briefcase: <Briefcase className="w-5 h-5" />,
    CheckCircle: <CheckCircle className="w-5 h-5" />,
    Calendar: <Calendar className="w-5 h-5" />,
    GraduationCap: <GraduationCap className="w-5 h-5" />,
    Activity: <Activity className="w-5 h-5" />,
  };

  // Convert preferences to sidebar items with icons
  const mainSidebarItems = preferences.mainItems.map(item => ({
    href: item.href,
    icon: iconMap[item.icon as keyof typeof iconMap] || <LayoutDashboard className="w-5 h-5" />,
    label: item.label,
  }));

  const moreItems = preferences.moreItems.map(item => ({
    href: item.href,
    icon: iconMap[item.icon as keyof typeof iconMap] || <BookOpen className="w-5 h-5" />,
    label: item.label,
  }));

  // Settings item is separated at the bottom
  const settingsItem = {
    href: '/settings',
    icon: <Settings className="w-5 h-5" />,
    label: 'Settings',
  };

  // Check if any "More" items are active
  const hasActiveMoreItem = moreItems.some(item =>
    pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
  );

  const toggleMore = () => {
    setIsMoreExpanded(!isMoreExpanded);
  };

  // Show loading skeleton while preferences are loading
  if (loading) {
    return (
      <aside className="bg-[var(--white-grey)] h-screen fixed left-0 top-0 flex flex-col w-60 z-20 shadow-sm hidden lg:flex">
        <div className="h-16 flex items-center px-6">
          <div className="text-[2rem] font-bold text-[var(--glide-blue)]">Glide</div>
        </div>
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          <div className="space-y-1">
            {/* Loading skeleton */}
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-[var(--lighter-grey)] rounded-2xl animate-pulse"></div>
            ))}
            <div className="h-12 bg-[var(--lighter-grey)] rounded-2xl animate-pulse"></div>
          </div>
        </nav>
        <div className="px-3 py-6 mt-auto">
          <div className="h-12 bg-[var(--lighter-grey)] rounded-2xl animate-pulse"></div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="bg-[var(--white-grey)] h-screen fixed left-0 top-0 flex flex-col w-60 z-20 shadow-sm hidden lg:flex">
      <div className="h-16 flex items-center px-6">
        <Link
          href="/dashboard"
          className="text-[2rem] font-bold text-[var(--glide-blue)] hover:text-[var(--blue-accent-hover)] transition-colors cursor-pointer"
        >
          Glide
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <div className="space-y-1">
          {/* Main sidebar items */}
          {mainSidebarItems.map((item) => (
            <SidebarItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              isActive={pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))}
            />
          ))}

          {/* More collapsible section - only show if there are items */}
          {moreItems.length > 0 && (
            <CollapsibleSidebarItem
              label="More"
              isExpanded={isMoreExpanded}
              onToggle={toggleMore}
              hasActiveChild={hasActiveMoreItem}
            >
              {moreItems.map((item) => (
                <SidebarItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  isActive={pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))}
                />
              ))}
            </CollapsibleSidebarItem>
          )}
        </div>
      </nav>

      <div className="px-3 py-6 mt-auto space-y-3">
        {/* Quick Action Icons */}
        <div className="flex items-center justify-between gap-0.5 w-full">
          <Link
            href="/study-center/lecture-summarizer"
            className="group relative flex-1 flex items-center justify-center p-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--light-grey)] rounded-lg transition-colors"
          >
            <Mic className="w-4 h-4" />
            <span className="absolute bottom-full mb-1 hidden group-hover:block px-1.5 py-0.5 text-[10px] text-[var(--primary-color)] bg-[var(--light-grey)] border border-[var(--lighter-grey)] rounded shadow-sm whitespace-nowrap">
              Lecture
            </span>
          </Link>
          <Link
            href="/assignments"
            className="group relative flex-1 flex items-center justify-center p-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--light-grey)] rounded-lg transition-colors"
          >
            <ClipboardList className="w-4 h-4" />
            <span className="absolute bottom-full mb-1 hidden group-hover:block px-1.5 py-0.5 text-[10px] text-[var(--primary-color)] bg-[var(--light-grey)] border border-[var(--lighter-grey)] rounded shadow-sm whitespace-nowrap">
              Tasks
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setIsReferralModalOpen(true)}
            className="group relative flex-1 flex items-center justify-center p-2 text-[var(--secondary-color)] hover:text-[var(--primary-color)] hover:bg-[var(--light-grey)] rounded-lg transition-colors"
          >
            <Gift className="w-4 h-4" />
            <span className="absolute bottom-full mb-1 hidden group-hover:block px-1.5 py-0.5 text-[10px] text-[var(--primary-color)] bg-[var(--light-grey)] border border-[var(--lighter-grey)] rounded shadow-sm whitespace-nowrap">
              Refer
            </span>
          </button>
        </div>

        {/* Settings */}
        <SidebarItem
          href={settingsItem.href}
          icon={settingsItem.icon}
          label={settingsItem.label}
          isActive={pathname === settingsItem.href}
        />
      </div>

      {/* Referral Share Modal */}
      <ReferralShareModal
        open={isReferralModalOpen}
        onOpenChange={setIsReferralModalOpen}
        referralCode={referralCode}
        referralLink={referralCode ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register?ref=${referralCode}` : ''}
      />
    </aside>
  );
}
