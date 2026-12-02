'use client';

/**
 * Waitlist Page - Shown to non-Belhaven users after setup
 * Informs users that their school is not yet supported
 */

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { Mail, Clock, CheckCircle } from 'lucide-react';

export default function WaitlistPage() {
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }

    // Load user's school information from Firebase
    const loadSchoolInfo = async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/auth/canvas-credentials', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setSchoolInfo({
            institutionName: data.institutionName || 'your institution',
            canvasUrl: data.canvasUrl
          });
        }
      } catch (error) {
        console.error('Error loading school info:', error);
      } finally {
        setLoading(false);
      }
    };

    setUserEmail(user.email || '');
    loadSchoolInfo();
  }, [user, router]);

  const handleNotifyMe = async () => {
    if (!schoolInfo) return;

    try {
      const response = await fetch('/api/waitlist/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: userEmail,
          schoolId: 'custom',
          schoolName: schoolInfo.institutionName,
          timestamp: new Date().toISOString()
        }),
      });

      if (response.ok) {
        alert('Thank you! We&apos;ll notify you when we expand to your school.');
      }
    } catch (error) {
      console.error('Error adding to waitlist:', error);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        {/* Main Card */}
        <div className="bg-[var(--card)] rounded-3xl shadow-xl p-8 md:p-12">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center">
              <Clock className="w-10 h-10 text-amber-600" />
            </div>
          </div>

          {/* Header */}
          <h1 className="text-3xl md:text-4xl font-bold text-[var(--text-primary)] text-center mb-4">
            Your School is Coming Soon!
          </h1>

          <p className="text-lg text-[var(--text-secondary)] text-center mb-8">
            Thank you for signing up! You&apos;ve successfully set up your account with{' '}
            <span className="font-semibold text-[var(--text-primary)]">{schoolInfo?.institutionName}</span>.
          </p>

          {/* Info Box */}
          <div className="bg-blue-50 rounded-2xl p-6 mb-8 border border-blue-100">
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                  <Mail className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                  Currently, Glide is only available for Belhaven University students
                </h3>
                <p className="text-sm text-[var(--text-primary)] mb-4">
                  We&apos;re working hard to expand to more schools. Your account has been created and we&apos;ve saved your preferences.
                  We&apos;ll send you an email at <span className="font-medium">{userEmail}</span> as soon as we launch at {schoolInfo?.institutionName}.
                </p>
                <button
                  onClick={handleNotifyMe}
                  className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-all duration-200"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Confirm Notification
                </button>
              </div>
            </div>
          </div>

          {/* What's Next */}
          <div className="space-y-4 mb-8">
            <h3 className="font-semibold text-[var(--text-primary)] text-lg">What happens next?</h3>
            <ul className="space-y-3">
              <li className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center mt-0.5">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </div>
                <p className="text-[var(--text-primary)]">Your account is saved and ready to go</p>
              </li>
              <li className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center mt-0.5">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </div>
                <p className="text-[var(--text-primary)]">We&apos;ll notify you via email when we expand to your school</p>
              </li>
              <li className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center mt-0.5">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </div>
                <p className="text-[var(--text-primary)]">You can log back in anytime once we launch at your school</p>
              </li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={handleLogout}
              className="flex-1 px-6 py-3 bg-[var(--muted)] hover:bg-[var(--muted)] text-[var(--text-primary)] font-medium rounded-xl transition-all duration-200"
            >
              Sign Out
            </button>
            <button
              onClick={() => window.location.href = 'https://glide.com'}
              className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all duration-200"
            >
              Learn More About Glide
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-sm text-[var(--text-secondary)]">
            Have questions? Contact us at{' '}
            <a href="mailto:support@glide.com" className="text-blue-600 hover:text-blue-700 font-medium">
              support@glide.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
