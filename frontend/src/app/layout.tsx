import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthContextProvider } from "../context/AuthContext";
import { SidebarPreferencesProvider } from "../context/SidebarPreferencesContext";
import { StudyCenterFavoritesProvider } from "../context/StudyCenterFavoritesContext";
import { UserSettingsProvider } from "../context/UserSettingsContext";
import { GlobalLoadingProvider } from "../context/GlobalLoadingContext";
import { CanvasApiKeyProvider } from "../context/CanvasApiKeyContext";
import { SubscriptionProvider } from "../context/SubscriptionContext";
import { TokenProvider } from "../context/TokenContext";
import { ClientLayout } from "@/components/ClientLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AuthWrapper } from "@/components/AuthWrapper";
import { SubscriptionGuard } from "@/components/SubscriptionGuard";
import { PageTracker } from "@/components/PageTracker";
import { Analytics } from "@vercel/analytics/react";
import { OutOfTokensModalWrapper } from "@/components/OutOfTokensModalWrapper";
import TestSchoolSwitcher from "@/components/TestSchoolSwitcher";
import { ThemeScript } from "@/components/ThemeScript";
import { DynamicFavicon } from "@/components/DynamicFavicon";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://yourdomain.com'),
  title: {
    default: 'Glide',
    template: '%s | Glide'
  },
  description: 'Transform your Canvas LMS experience with AI-powered tools. Get grade analytics, unified calendar, smart notes, and 20+ study tools in one beautiful dashboard.',
  keywords: ['Canvas LMS', 'Canvas LMS wrapper', 'better Canvas', 'Canvas dashboard', 'Canvas alternative', 'student dashboard', 'grade analytics', 'study tools', 'AI education', 'learning management system', 'student productivity', 'academic tools', 'Canvas enhancement', 'Canvas integration'],
  authors: [{ name: 'Glide' }],
  creator: 'Glide',
  publisher: 'Glide',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    title: 'Glide',
    description: 'Transform your Canvas LMS experience with AI-powered tools. Get grade analytics, unified calendar, smart notes, and 20+ study tools in one beautiful dashboard.',
    siteName: 'Glide',
    images: [{
      url: '/glide.png',
      width: 1200,
      height: 630,
      alt: 'Glide'
    }]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Glide',
    description: 'Transform your Canvas LMS experience with AI-powered tools',
    images: ['/glide.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <DynamicFavicon />
        <AuthContextProvider>
          <AuthWrapper>
            <ProtectedRoute>
              <GlobalLoadingProvider>
                <CanvasApiKeyProvider>
                  <SubscriptionProvider>
                    <SubscriptionGuard>
                      <TokenProvider>
                        <SidebarPreferencesProvider>
                          <StudyCenterFavoritesProvider>
                            <UserSettingsProvider>
                              <PageTracker />
                              <ClientLayout>{children}</ClientLayout>
                              <OutOfTokensModalWrapper />
                              <TestSchoolSwitcher />
                            </UserSettingsProvider>
                          </StudyCenterFavoritesProvider>
                        </SidebarPreferencesProvider>
                      </TokenProvider>
                    </SubscriptionGuard>
                  </SubscriptionProvider>
                </CanvasApiKeyProvider>
              </GlobalLoadingProvider>
            </ProtectedRoute>
          </AuthWrapper>
        </AuthContextProvider>
        <Analytics />
      </body>
    </html>
  );
}
