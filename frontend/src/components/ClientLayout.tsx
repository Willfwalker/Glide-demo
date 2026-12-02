'use client'

import { useState } from 'react'
import { EnhancedGlobalSearch } from './EnhancedGlobalSearch'
import { Sidebar } from './Sidebar'
import { MobileBottomNav } from './MobileBottomNav'
import { MobileMenu } from './MobileMenu'
import { ScrollbarManager } from './ScrollbarManager'
import { PatchNotesModal } from './PatchNotesModal'
import { LearningAssistantContainer } from './LearningAssistant'
import { usePathname } from 'next/navigation'
import { useAuth } from '../context/AuthContext'
import { useCanvasApiErrorHandler } from '@/hooks/useCanvasApiErrorHandler'

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user } = useAuth() as { user: any }
  const [showPatchNotes, setShowPatchNotes] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Set up global Canvas API error handler
  useCanvasApiErrorHandler()

  // Don't show sidebar on landing, login, register, setup wizard, waitlist, subscribe, or legal document pages
  const isPublicPage = ['/landing', '/login', '/register', '/setup-wizard', '/waitlist', '/subscribe', '/terms', '/privacy', '/cookies'].includes(pathname)

  // Show patch notes modal when user first visits (only if they haven't completed the survey)
  // DISABLED - Survey no longer showing
  // useEffect(() => {
  //   if (user && !isPublicPage && !loading && !hasCompletedSurvey) {
  //     // Small delay to ensure page is loaded
  //     const timer = setTimeout(() => {
  //       setShowPatchNotes(true)
  //     }, 1000)
  //     return () => clearTimeout(timer)
  //   }
  // }, [user, isPublicPage, loading, hasCompletedSurvey])

  if (isPublicPage) {
    return (
      <>
        <ScrollbarManager />
        {children}
        {/* No global search for public pages */}
      </>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--light-grey)]" suppressHydrationWarning>
      <ScrollbarManager />
      <Sidebar />
      <div className="ml-0 lg:ml-[var(--sidebar-width,240px)] pb-20 lg:pb-0 transition-[margin] duration-75">
        {children}
      </div>

      {/* Mobile Bottom Navigation */}
      {user && <MobileBottomNav onMoreClick={() => setIsMobileMenuOpen(true)} />}

      {/* Mobile "More" Menu */}
      {user && <MobileMenu isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />}

      {/* Only show global search for authenticated users */}
      {user && <EnhancedGlobalSearch />}

      {/* Learning Assistant Chatbot */}
      {user && <LearningAssistantContainer />}

      {/* Patch Notes Modal */}
      <PatchNotesModal
        isOpen={showPatchNotes}
        onClose={() => setShowPatchNotes(false)}
      />
    </div>
  )
}
