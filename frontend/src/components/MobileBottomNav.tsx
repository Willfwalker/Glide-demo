'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  Calendar,
  Menu
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileBottomNavProps {
  onMoreClick: () => void;
}

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  matchPaths?: string[];
}

const navItems: NavItem[] = [
  {
    href: '/dashboard',
    icon: LayoutDashboard,
    label: 'Home',
    matchPaths: ['/dashboard']
  },
  {
    href: '/courses',
    icon: BookOpen,
    label: 'Courses',
    matchPaths: ['/courses']
  },
  {
    href: '/assignments',
    icon: ClipboardList,
    label: 'Tasks',
    matchPaths: ['/assignments']
  },
  {
    href: '/calendar',
    icon: Calendar,
    label: 'Calendar',
    matchPaths: ['/calendar']
  }
];

export function MobileBottomNav({ onMoreClick }: MobileBottomNavProps) {
  const pathname = usePathname();

  const isActive = (item: NavItem) => {
    if (item.matchPaths) {
      return item.matchPaths.some(path =>
        pathname === path || pathname.startsWith(path + '/')
      );
    }
    return pathname === item.href;
  };

  // Check if current page is in "More" section
  const isMoreActive = ['/study-center', '/todo', '/settings', '/announcements'].some(
    path => pathname === path || pathname.startsWith(path + '/')
  );

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-[var(--card)] border-t border-[var(--border)] safe-area-bottom">
      <div className="flex items-center justify-around h-16 px-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full pt-1 pb-1 transition-colors duration-150",
                active
                  ? "text-[var(--glide-blue)]"
                  : "text-[var(--text-secondary)]"
              )}
            >
              <Icon className={cn("w-6 h-6 mb-0.5", active && "stroke-[2.5px]")} />
              <span className={cn(
                "text-[10px] font-medium",
                active && "font-semibold"
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* More button */}
        <button
          type="button"
          onClick={onMoreClick}
          className={cn(
            "flex flex-col items-center justify-center flex-1 h-full pt-1 pb-1 transition-colors duration-150",
            isMoreActive
              ? "text-[var(--glide-blue)]"
              : "text-[var(--text-secondary)]"
          )}
        >
          <Menu className={cn("w-6 h-6 mb-0.5", isMoreActive && "stroke-[2.5px]")} />
          <span className={cn(
            "text-[10px] font-medium",
            isMoreActive && "font-semibold"
          )}>
            More
          </span>
        </button>
      </div>
    </nav>
  );
}
