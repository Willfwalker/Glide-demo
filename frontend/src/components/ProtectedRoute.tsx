'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { MaintenancePage } from './MaintenancePage';

const MAINTENANCE_MODE = false; // Set to false when maintenance is complete

interface ProtectedRouteProps {
  children: React.ReactNode;
}

// Define public routes that don't require authentication
const publicRoutes = [
  '/',
  '/landing',
  '/login',
  '/register',
  '/terms',
  '/privacy',
  '/cookies'
];

// Routes that should still work during maintenance (landing, legal pages)
const maintenanceAllowedRoutes = [
  '/',
  '/landing',
  '/terms',
  '/privacy',
  '/cookies'
];

// Define routes that require authentication but not Canvas credentials
const authOnlyRoutes = [
  '/setup-wizard'
];

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading, isInitialized, setupStatus, setupLoading } = useAuth() as {
    user: any;
    loading: boolean;
    isInitialized: boolean;
    setupStatus: any;
    setupLoading: boolean;
    isSetupRequired: () => boolean;
  };
  const router = useRouter();
  const pathname = usePathname();

  const isMaintenanceBlocked = MAINTENANCE_MODE && !maintenanceAllowedRoutes.includes(pathname);

  useEffect(() => {
    // Skip all redirects during maintenance
    if (isMaintenanceBlocked) return;

    // Skip protection for public routes
    if (publicRoutes.includes(pathname)) {
      return;
    }

    // Only redirect after auth is fully initialized to prevent flashes
    if (isInitialized && !loading && !user) {
      const loginUrl = `/login?redirect=${encodeURIComponent(pathname)}`;
      router.push(loginUrl);
      return;
    }

    // Check setup status for authenticated users on protected routes
    if (isInitialized && !loading && user && !authOnlyRoutes.includes(pathname)) {
      // Only redirect if we have a definitive setup status (not null) and setup is required
      // Important: setupStatus can be null during loading or if there's a network error
      // We should only redirect when we're certain setup is incomplete
      if (setupStatus !== null && !setupLoading) {
        // Only check if setup is required when we have a valid status object
        if (setupStatus.isSetupComplete === false) {
          router.push('/setup-wizard');
          return;
        }
      }
    }
  }, [user, loading, isInitialized, pathname, router, setupStatus, setupLoading, isMaintenanceBlocked]);

  // During maintenance, block everything except allowed routes
  if (isMaintenanceBlocked) {
    return <MaintenancePage />;
  }

  // For public routes, always render children
  if (publicRoutes.includes(pathname)) {
    return <>{children}</>;
  }

  // For auth-only routes (like setup-wizard), render if user is authenticated
  if (authOnlyRoutes.includes(pathname)) {
    // Show loading state only while authentication is being determined
    if (loading || !isInitialized) {
      return (
        <div className="min-h-screen bg-[var(--light-grey)] flex items-center justify-center">
          <div className="text-center">
            <div className="mb-4">
              <div className="text-4xl font-bold text-[var(--glide-blue)]">
                Glide
              </div>
            </div>
            <div className="flex justify-center space-x-1 mt-4">
              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
          </div>
        </div>
      );
    }
    return <>{children}</>;
  }

  // For protected routes, show loading only during initial auth check
  // Don't show loading for setupLoading - let it happen in background to avoid flash
  if (loading || !isInitialized) {
    return (
      <div className="min-h-screen bg-[var(--light-grey)] flex items-center justify-center">
        <div className="text-center">
          <div className="mb-4">
            <div className="text-4xl font-bold text-[var(--glide-blue)]">
              Glide
            </div>
          </div>
          <div className="flex justify-center space-x-1 mt-4">
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
