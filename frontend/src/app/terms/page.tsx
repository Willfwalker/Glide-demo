'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Header } from '@/components/Header';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Terms of Service" />

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Back to Registration Link */}
        <div className="mb-6">
          <Link
            href="/register"
            className="flex items-center text-[var(--glide-blue)] hover:text-blue-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Registration
          </Link>
        </div>

        {/* Document Info */}
        <div className="mb-8">
          <p className="text-[var(--secondary-color)]">
            Effective Date: December 25, 2024 | Last Updated: December 25, 2024
          </p>
        </div>
        <div className="bg-[var(--card)] rounded-lg shadow-sm p-8">
          <div className="prose prose-lg max-w-none">
            
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">1. Acceptance of Terms</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                By accessing or using Glide (&quot;Service,&quot; &quot;Platform,&quot; &quot;App&quot;), provided by Glide, LLC (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;),
                you (&quot;User,&quot; &quot;you,&quot; or &quot;your&quot;) agree to be bound by these Terms of Service (&quot;Terms&quot;). If you are under 18 years of age,
                you represent that your parent or legal guardian has reviewed and agreed to these Terms on your behalf.
              </p>
              <p className="text-[var(--secondary-color)] leading-relaxed font-semibold">
                IF YOU DO NOT AGREE TO THESE TERMS, DO NOT USE THE SERVICE.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">2. Description of Service</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                Glide is an educational technology platform that provides:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2">
                <li>Integration with Learning Management Systems (LMS) including Canvas</li>
                <li>Google Workspace for Education integration and document management</li>
                <li>AI-powered study tools including study guides, practice quizzes, and academic analytics</li>
                <li>Course management and assignment tracking</li>
                <li>Note-taking and document creation tools</li>
                <li>Academic performance analytics and insights</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">3. Educational Data and Student Privacy</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.1 FERPA Compliance</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We comply with the Family Educational Rights and Privacy Act (FERPA) and act as a school official with 
                legitimate educational interests when processing student educational records on behalf of educational institutions.
              </p>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.2 COPPA Compliance</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                For users under 13 years of age, we comply with the Children&apos;s Online Privacy Protection Act (COPPA).
                We do not knowingly collect personal information from children under 13 without verifiable parental consent.
                If we discover we have collected information from a child under 13 without proper consent, we will delete such information immediately.
              </p>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">3.3 Student Data Authorization</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                By using the Service, educational institutions and users authorize us to:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Access and process educational records and data from connected LMS platforms</li>
                <li>Store and analyze academic performance data for educational purposes</li>
                <li>Generate insights and recommendations to improve learning outcomes</li>
                <li>Integrate with Google Workspace for Education for document management</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">4. Google Workspace Integration</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.1 Google API Services Compliance</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                Our integration with Google services complies with Google&apos;s API Services User Data Policy. We:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Request only necessary permissions for educational functionality</li>
                <li>Use Google user data solely for providing and improving educational services</li>
                <li>Do not transfer Google user data to third parties except as necessary for service provision</li>
                <li>Maintain appropriate security measures for Google user data</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">4.2 OAuth Consent and Permissions</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                The Service requests the following Google API scopes:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li><code className="bg-[var(--muted)] px-2 py-1 rounded">drive.file</code> - Create and manage educational documents in Google Drive</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">5. User Conduct and Acceptable Use</h2>
              
              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">5.1 Permitted Uses</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                You may use the Service for legitimate educational purposes, including:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Managing coursework and assignments</li>
                <li>Creating and organizing study materials</li>
                <li>Collaborating on educational projects</li>
                <li>Tracking academic progress</li>
              </ul>

              <h3 className="text-xl font-semibold text-[var(--primary-color)] mb-3">5.2 Prohibited Uses</h3>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                You may not:
              </p>
              <ul className="list-disc pl-6 text-[var(--secondary-color)] space-y-2 mb-4">
                <li>Use the Service for any unlawful purpose or in violation of applicable laws</li>
                <li>Share login credentials or allow unauthorized access to your account</li>
                <li>Attempt to gain unauthorized access to other users&apos; data or accounts</li>
                <li>Upload, share, or create content that is harmful, offensive, or inappropriate</li>
                <li>Use the Service to cheat, plagiarize, or engage in academic dishonesty</li>
                <li>Interfere with or disrupt the Service&apos;s functionality or security</li>
                <li>Reverse engineer, decompile, or attempt to extract source code</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">6. Limitation of Liability</h2>
              
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
                <p className="text-sm text-yellow-800 font-semibold uppercase tracking-wide">
                  IMPORTANT LEGAL NOTICE
                </p>
              </div>
              
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4 font-semibold">
                THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED,
                INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
              </p>
              
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4 font-semibold">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, GLIDE, LLC SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, 
                SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF DATA, LOSS OF PROFITS, 
                OR BUSINESS INTERRUPTION, ARISING FROM YOUR USE OF THE SERVICE.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">7. Contact Information</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                For questions about these Terms or the Service, contact us at:
              </p>
              <div className="bg-[var(--muted)] p-4 rounded-lg">
                <p className="text-[var(--secondary-color)]">
                  <strong>Glide, LLC</strong><br />
                  Email: admin@glide.study
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-[var(--primary-color)] mb-4">8. Changes to Terms</h2>
              <p className="text-[var(--secondary-color)] leading-relaxed mb-4">
                We may update these Terms from time to time. We will notify users of material changes through the Service or by email. 
                Your continued use of the Service after such changes constitutes acceptance of the updated Terms.
              </p>
            </section>

            <div className="border-t border-[var(--border)] pt-8 mt-8">
              <p className="text-center text-[var(--secondary-color)] font-semibold">
                By using the Glide Service, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service.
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
            href="/privacy" 
            className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
          >
            View Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
