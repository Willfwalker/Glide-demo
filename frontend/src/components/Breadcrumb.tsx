'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

interface BreadcrumbProps {
  className?: string;
}

export function Breadcrumb({ className = '' }: BreadcrumbProps) {
  const router = useRouter();
  const pathname = usePathname();

  // Don't show back button on sidebar/main navigation pages
  const skipRoutes = [
    '/', '/dashboard', '/login', '/register', '/landing', '/waitlist',
    '/cookies', '/privacy', '/terms', '/setup-wizard',
    '/courses', '/calendar', '/study-center', '/assignments', '/announcements', '/todo', '/settings'
  ];
  if (skipRoutes.includes(pathname)) {
    return null;
  }

  return (
    <div className={`px-4 sm:px-6 pt-4 ${className}`}>
      <button
        onClick={() => router.back()}
        className="flex items-center text-[var(--glide-blue)] hover:text-[var(--glide-blue-dark)] transition-colors text-base font-medium"
      >
        <ChevronLeft className="w-5 h-5 mr-1" />
        Back
      </button>
    </div>
  );
}

export default Breadcrumb;
