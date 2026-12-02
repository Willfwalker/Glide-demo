'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function PrivacyPolicy() {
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
          <h1 className="text-3xl font-bold text-[var(--primary-color)] mt-4">Privacy Policy</h1>
          <p className="text-[var(--secondary-color)] mt-2">
            Effective Date: January 3, 2025 | Last Updated: January 3, 2025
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
                Glide, LLC (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) is committed to protecting the privacy and security of personal 
                information collected through our educational technology platform, Glide (&quot;Service,&quot; &quot;Platform,&quot; &quot;App&quot;). 
                This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Service.
              </p>
              <p className="text-[var(--secondary-color)] leading-relaxed font-semibold">
                This Privacy Policy applies to all users of the Glide Service, including students, educators, and educational institutions.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">2. Information We Collect</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">2.1 Personal Information</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We collect the following types of personal information:
              </p>
              
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Account Information:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Name and email address</li>
                  <li>Educational institution affiliation</li>
                  <li>User preferences and settings</li>
                  <li>Profile information</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Educational Data:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Course enrollment information</li>
                  <li>Assignment and grade data from connected LMS platforms</li>
                  <li>Academic performance metrics and analytics</li>
                  <li>Study habits and learning patterns</li>
                  <li>Documents and notes created through the platform</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Technical Information:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Device information and browser type</li>
                  <li>IP address and location data (general geographic area)</li>
                  <li>Usage patterns and interaction data</li>
                  <li>Log files and error reports</li>
                </ul>
              </div>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">2.2 Information from Third-Party Services</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We collect information from integrated services including:
              </p>
              
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Canvas LMS Integration:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Course rosters and enrollment data</li>
                  <li>Assignment submissions and grades</li>
                  <li>Discussion forum participation</li>
                  <li>Calendar events and due dates</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Google Workspace Integration:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Document creation and modification data</li>
                  <li>File organization and folder structure</li>
                  <li>Collaboration and sharing activities</li>
                  <li>Drive storage usage patterns</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">3. How We Use Your Information</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.1 Educational Services</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We use your information to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Provide core educational platform functionality</li>
                <li>Sync data from connected LMS platforms</li>
                <li>Generate personalized study materials and recommendations</li>
                <li>Create academic performance analytics and insights</li>
                <li>Facilitate document creation and organization</li>
                <li>Enable collaboration and sharing features</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.2 Service Improvement</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We use aggregated and de-identified data to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Improve platform functionality and user experience</li>
                <li>Develop new educational features and tools</li>
                <li>Conduct research on learning effectiveness</li>
                <li>Optimize AI and machine learning algorithms</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.3 Google User Data Usage</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                When you connect your Google account to our platform, we use Google user data specifically to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li><strong>Document Management:</strong> Create, edit, and organize educational documents in your Google Drive</li>
                <li><strong>Calendar Integration:</strong> Access and manage your Google Calendar for assignment tracking and scheduling</li>
                <li><strong>Authentication:</strong> Verify your identity and maintain secure access to your account</li>
                <li><strong>File Organization:</strong> Create and manage folder structures for your academic materials</li>
                <li><strong>Collaboration:</strong> Enable sharing and collaboration features through Google Workspace</li>
                <li><strong>Backup and Sync:</strong> Ensure your educational content is safely stored and synchronized</li>
              </ul>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We use Google user data in compliance with Google&apos;s API Services User Data Policy and only for educational purposes directly related to the functionality you have authorized.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">4. Information Sharing and Disclosure</h2>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.1 Educational Institutions</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We share student information with authorized educational institution personnel as permitted by FERPA and other applicable laws. This includes:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Academic performance data and analytics</li>
                <li>Assignment submissions and grades</li>
                <li>Attendance and participation records</li>
                <li>Learning progress and outcomes</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.2 Service Providers and Third-Party Integrations</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We share, transfer, or disclose Google user data and other personal information with the following specific third-party service providers and integrated services:
              </p>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Google Services:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Google Drive API:</strong> For document storage, creation, and management</li>
                  <li><strong>Google Docs API:</strong> For document creation and editing functionality</li>
                  <li><strong>Google Calendar API:</strong> For calendar integration and event management (when authorized)</li>
                  <li><strong>Google Workspace for Education:</strong> For educational document collaboration</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Providing core document management and collaboration features<br/>
                  <strong>Data Shared:</strong> Document content, file metadata, calendar events, user authentication tokens
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Canvas LMS Integration:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Canvas by Instructure:</strong> Learning Management System integration</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Retrieving course data, assignments, grades, and academic information<br/>
                  <strong>Data Shared:</strong> Course enrollment data, assignment information, grades, academic performance metrics
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Firebase Services (Google):</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Firebase Authentication:</strong> User authentication and account management</li>
                  <li><strong>Firebase Firestore:</strong> Database storage for user data and application state</li>
                  <li><strong>Firebase Analytics:</strong> Usage analytics and performance monitoring</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Core application infrastructure, user management, and analytics<br/>
                  <strong>Data Shared:</strong> User profiles, application data, usage patterns, authentication information
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">AI and Machine Learning Services:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Google Gemini AI:</strong> AI-powered study tools, content generation, and academic assistance</li>
                  <li><strong>RunPod Whisper API:</strong> Audio transcription for lecture notes</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Providing AI-enhanced educational features and transcription services<br/>
                  <strong>Data Shared:</strong> User-generated content, audio files, study materials, academic documents
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Analytics and Performance:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Google Analytics:</strong> Website and application usage analytics</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Understanding user behavior and improving platform performance<br/>
                  <strong>Data Shared:</strong> Usage patterns, page views, feature interactions, anonymized user data
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Infrastructure and Hosting:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1 mb-2">
                  <li><strong>Vercel:</strong> Application hosting and deployment</li>
                </ul>
                <p className="text-sm text-[var(--secondary-color)] pl-6 mb-2">
                  <strong>Purpose:</strong> Hosting and delivering the web application<br/>
                  <strong>Data Shared:</strong> Application data in transit, user requests, technical logs
                </p>
              </div>

              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                All service providers are contractually bound to protect your information and use it only for specified purposes. We ensure that any third-party access to Google user data complies with Google&apos;s API Services User Data Policy and applicable privacy laws.
              </p>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.3 Google User Data Specific Disclosures</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                For users who connect their Google accounts to our platform, we specifically share, transfer, or disclose Google user data with:
              </p>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Google LLC and its affiliates:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Google Drive, Google Docs, Google Calendar, and other Google Workspace services</li>
                  <li>Google Cloud Platform services (Firebase, Analytics)</li>
                  <li>Google AI services (Gemini)</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Educational Institutions:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>Your school or educational institution (when you are enrolled as a student)</li>
                  <li>Authorized educational personnel with legitimate educational interests</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">No Sale or Commercial Use:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>We do not sell Google user data to third parties</li>
                  <li>We do not use Google user data for advertising purposes</li>
                  <li>We do not share Google user data for commercial purposes unrelated to providing educational services</li>
                </ul>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-semibold text-[var(--primary-color)] mb-2">Data Minimization:</h4>
                <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-1">
                  <li>We only access the minimum Google user data necessary for educational functionality</li>
                  <li>We only share Google user data when required for core educational features</li>
                  <li>We regularly review and minimize data access and sharing</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">5. Student Privacy Protections</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">5.1 FERPA Compliance</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We comply with the Family Educational Rights and Privacy Act (FERPA) by:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Acting as a school official with legitimate educational interests</li>
                <li>Using educational records only for authorized educational purposes</li>
                <li>Maintaining appropriate security safeguards for educational records</li>
                <li>Not re-disclosing educational records without proper authorization</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">5.2 COPPA Compliance</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                For users under 13 years of age:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>We obtain verifiable parental consent before collecting personal information</li>
                <li>We collect only information necessary for educational purposes</li>
                <li>Parents may review, modify, or delete their child&apos;s information</li>
                <li>We do not condition participation on disclosure of unnecessary information</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">6. Data Security</h2>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">6.1 Security Measures</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We implement comprehensive security measures including:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Encryption of data in transit using TLS/SSL protocols</li>
                <li>Encryption of sensitive data at rest using industry-standard algorithms</li>
                <li>Multi-factor authentication and access controls</li>
                <li>Regular security audits and vulnerability assessments</li>
                <li>Employee training on data protection and security practices</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">5.2 Incident Response</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                In the event of a security incident:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>We will investigate and contain the incident promptly</li>
                <li>Affected users and institutions will be notified within 72 hours</li>
                <li>We will provide detailed information about the incident and response measures</li>
                <li>We will implement additional safeguards to prevent similar incidents</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">7. Your Rights and Choices</h2>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">7.1 Access and Correction</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                You have the right to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Access your personal information stored in our systems</li>
                <li>Request correction of inaccurate or incomplete information</li>
                <li>Update your account settings and preferences</li>
                <li>Export your data in a portable format</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">7.2 Deletion and Retention</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                You may request deletion of your personal information, subject to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Legal and regulatory retention requirements</li>
                <li>Legitimate business needs and contractual obligations</li>
                <li>Educational institution policies and requirements</li>
                <li>Technical limitations and backup retention periods</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">8. Contact Information</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                For questions about this Privacy Policy or our privacy practices, contact us at:
              </p>
              <div className="bg-[var(--muted)] p-4 rounded-lg">
                <p className="text-[var(--secondary-color)]">
                  <strong>Privacy Officer</strong><br />
                  Glide, LLC<br />
                  Email: admin@glide.study
                </p>
                <p className="text-[var(--secondary-color)] mt-3">
                  <strong>Data Protection Officer (EU Users):</strong><br />
                  Email: admin@glide.study
                </p>
              </div>
            </section>

            <div className="border-t border-[var(--border)] pt-8 mt-8">
              <p className="text-center text-[var(--secondary-color)] font-semibold">
                This Privacy Policy is effective as of the date listed above and applies to all information collected by Glide, LLC through the Glide educational platform.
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
          <Link 
            href="/terms" 
            className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
          >
            View Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
