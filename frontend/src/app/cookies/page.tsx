'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function CookiePolicy() {
  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      {/* Header */}
      <div className="bg-[var(--card)] border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center space-x-4">
            <Link 
              href="/register" 
              className="flex items-center text-[var(--glide-blue)] hover:text-blue-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Registration
            </Link>
          </div>
          <h1 className="text-3xl font-bold text-[var(--primary-color)] mt-4">Cookie Policy</h1>
          <p className="text-[var(--secondary-color)] mt-2">
            Effective Date: December 25, 2024 | Last Updated: December 25, 2024
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-[var(--card)] rounded-lg shadow-sm p-8">
          <div className="prose prose-lg max-w-none">
            
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">1. Introduction</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                This Cookie Policy explains how Glide, LLC (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) uses cookies and similar tracking 
                technologies on our educational platform, Glide (&quot;Service,&quot; &quot;Platform,&quot; &quot;App&quot;). This policy should be read in 
                conjunction with our Privacy Policy and Terms of Service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">2. What Are Cookies</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                Cookies are small text files that are stored on your device (computer, tablet, or mobile) when you visit a website. 
                They are widely used to make websites work more efficiently and to provide information to website owners about user 
                behavior and preferences.
              </p>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">2.1 Types of Cookies We Use</h3>
              <div className="space-y-4">
                <div>
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Session Cookies:</h4>
                  <p className="text-[var(--secondary-color)] leading-relaxed">
                    Temporary cookies that are deleted when you close your browser. These are essential for the basic functionality of our platform.
                  </p>
                </div>
                
                <div>
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Persistent Cookies:</h4>
                  <p className="text-[var(--secondary-color)] leading-relaxed">
                    Cookies that remain on your device for a specified period or until you delete them. These help us remember your preferences and improve your experience.
                  </p>
                </div>
                
                <div>
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">First-Party Cookies:</h4>
                  <p className="text-[var(--secondary-color)] leading-relaxed">
                    Cookies set directly by our website that can only be read by our domain.
                  </p>
                </div>
                
                <div>
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Third-Party Cookies:</h4>
                  <p className="text-[var(--secondary-color)] leading-relaxed">
                    Cookies set by external services integrated into our platform, such as analytics providers or authentication services.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">3. How We Use Cookies</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.1 Essential Cookies</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                These cookies are necessary for the platform to function properly and cannot be disabled:
              </p>
              
              <div className="space-y-4 mb-6">
                <div className="bg-[var(--muted)] p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Authentication Cookies:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Maintain your login session and verify your identity</li>
                    <li><strong>Duration:</strong> Session-based (deleted when browser closes)</li>
                    <li><strong>Data Collected:</strong> Session tokens, user authentication status</li>
                  </ul>
                </div>
                
                <div className="bg-[var(--muted)] p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Security Cookies:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Protect against cross-site request forgery and other security threats</li>
                    <li><strong>Duration:</strong> Session-based</li>
                    <li><strong>Data Collected:</strong> Security tokens, request validation data</li>
                  </ul>
                </div>
                
                <div className="bg-[var(--muted)] p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Functionality Cookies:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Remember your preferences and settings</li>
                    <li><strong>Duration:</strong> Up to 1 year</li>
                    <li><strong>Data Collected:</strong> Language preferences, theme settings, sidebar configurations</li>
                  </ul>
                </div>
              </div>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.2 Performance and Analytics Cookies</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                These cookies help us understand how users interact with our platform:
              </p>
              
              <div className="space-y-4 mb-6">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Usage Analytics:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Analyze platform usage patterns and performance</li>
                    <li><strong>Duration:</strong> Up to 2 years</li>
                    <li><strong>Data Collected:</strong> Page views, feature usage, session duration, error reports</li>
                    <li><strong>Third-Party Services:</strong> Google Analytics (if enabled)</li>
                  </ul>
                </div>
              </div>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.3 Educational Functionality Cookies</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                These cookies support educational features and integrations:
              </p>
              
              <div className="space-y-4 mb-6">
                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">LMS Integration Cookies:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Maintain connections with Canvas and other learning management systems</li>
                    <li><strong>Duration:</strong> Up to 90 days</li>
                    <li><strong>Data Collected:</strong> Integration status, sync preferences, last update timestamps</li>
                  </ul>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Google Workspace Cookies:</h4>
                  <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                    <li><strong>Purpose:</strong> Support Google Drive and Google Docs integration</li>
                    <li><strong>Duration:</strong> As determined by Google&apos;s policies</li>
                    <li><strong>Data Collected:</strong> OAuth tokens, file access permissions, document collaboration data</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">4. Cookie Management and Your Choices</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.1 Browser Settings</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                You can control cookies through your browser settings:
              </p>
              
              <div className="space-y-3 mb-6">
                <div className="border-l-4 border-blue-400 pl-4">
                  <h4 className="font-semibold text-[var(--primary-color)]">Chrome:</h4>
                  <p className="text-sm text-[var(--secondary-color)]">
                    Settings → Privacy and security → Cookies and other site data
                  </p>
                </div>
                
                <div className="border-l-4 border-orange-400 pl-4">
                  <h4 className="font-semibold text-[var(--primary-color)]">Firefox:</h4>
                  <p className="text-sm text-[var(--secondary-color)]">
                    Options → Privacy & Security → Cookies and Site Data
                  </p>
                </div>
                
                <div className="border-l-4 border-gray-400 pl-4">
                  <h4 className="font-semibold text-[var(--primary-color)]">Safari:</h4>
                  <p className="text-sm text-[var(--secondary-color)]">
                    Preferences → Privacy → Cookies and website data
                  </p>
                </div>
                
                <div className="border-l-4 border-green-400 pl-4">
                  <h4 className="font-semibold text-[var(--primary-color)]">Edge:</h4>
                  <p className="text-sm text-[var(--secondary-color)]">
                    Settings → Cookies and site permissions
                  </p>
                </div>
              </div>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.2 Platform-Specific Controls</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                Within the Glide platform, you can manage certain cookie preferences in your account settings under Privacy preferences.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">5. Impact of Disabling Cookies</h2>
              
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
                <h3 className="text-lg font-semibold text-yellow-800 mb-2">Essential Cookies</h3>
                <p className="text-yellow-700 text-sm">
                  Disabling essential cookies will prevent the platform from functioning properly. You will not be able to log in, 
                  maintain your session, or access core educational features.
                </p>
              </div>
              
              <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-4">
                <h3 className="text-lg font-semibold text-blue-800 mb-2">Performance Cookies</h3>
                <p className="text-blue-700 text-sm">
                  Disabling performance cookies may result in reduced ability to identify and fix technical issues, 
                  less personalized user experience, and difficulty in improving platform performance.
                </p>
              </div>
              
              <div className="bg-green-50 border-l-4 border-green-400 p-4">
                <h3 className="text-lg font-semibold text-green-800 mb-2">Educational Functionality Cookies</h3>
                <p className="text-green-700 text-sm">
                  Disabling educational functionality cookies may affect integration with LMS platforms like Canvas, 
                  Google Workspace document creation and management, and personalized study recommendations.
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">6. Updates to This Cookie Policy</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We may update this Cookie Policy from time to time to reflect changes in our cookie usage practices, 
                new features or services that use cookies, or updates to legal requirements. When we make material changes, 
                we will update the &quot;Last Updated&quot; date and notify users through the platform or by email.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">7. Contact Information</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                If you have questions about our use of cookies or this Cookie Policy, please contact us:
              </p>
              <div className="bg-[var(--muted)] p-4 rounded-lg">
                <p className="text-[var(--secondary-color)]">
                  <strong>Privacy Team</strong><br />
                  Glide, LLC<br />
                  Email: admin@glide.study
                </p>
                <p className="text-[var(--secondary-color)] mt-3">
                  For technical support with cookie settings or platform functionality:<br />
                  Email: admin@glide.study
                </p>
              </div>
            </section>

            <div className="border-t border-[var(--border)] pt-8 mt-8">
              <p className="text-center text-[var(--secondary-color)] font-semibold">
                This Cookie Policy is effective as of the date listed above and applies to all cookies and similar tracking technologies used by the Glide educational platform.
              </p>
            </div>

          </div>
        </div>

        {/* Navigation */}
        <div className="mt-8 flex justify-between">
          <Link 
            href="/register" 
            className="bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Registration
          </Link>
          <div className="space-x-4">
            <Link 
              href="/terms" 
              className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Terms of Service
            </Link>
            <Link 
              href="/privacy" 
              className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
