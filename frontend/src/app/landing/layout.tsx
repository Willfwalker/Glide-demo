import { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    absolute: 'Glide Study',
  },
  description: 'Glide supercharges your Canvas LMS with AI-powered tools: grade analytics, study guides, flashcard maker, lecture notes, OCR scanner, and 20+ features to boost your academic success.',
  keywords: ['Canvas LMS dashboard', 'AI study tools', 'grade analytics', 'flashcard maker', 'lecture notes', 'student productivity', 'study guide generator', 'academic success'],
  openGraph: {
    title: 'Glide Study',
    description: 'Transform your learning with 20+ AI-powered study tools. Grade analytics, flashcards, lecture notes, and more.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Glide Study',
    description: 'Transform your learning with 20+ AI-powered study tools',
  },
};

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
