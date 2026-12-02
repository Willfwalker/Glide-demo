'use client';

import { usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { ClientOnly } from './ClientOnly';

// Define public routes that don't need auth loading
const publicRoutes = [
  '/',
  '/landing',
  '/login',
  '/register',
  '/terms',
  '/privacy',
  '/cookies'
];

function AuthContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const authContext = useAuth() as { loading?: boolean; user?: any; isInitialized?: boolean } | undefined;
  
  // For public routes, always render immediately
  if (publicRoutes.includes(pathname)) {
    return <>{children}</>;
  }
  
  // Only show loading during initial authentication check
  // Remove the full-screen loading overlay to prevent jitter
  if (authContext?.loading && !authContext?.isInitialized) {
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

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ClientOnly fallback={<>{children}</>}>
      <AuthContent>{children}</AuthContent>
    </ClientOnly>
  );
}