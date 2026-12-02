'use client';

/**
 * Setup Wizard Page - Multi-step Canvas integration wizard
 * Guides users through Canvas domain and API key setup after account creation
 */

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import { getAuth } from 'firebase/auth';
import { WizardProgressIndicator } from './components/WizardProgressIndicator';
import { DomainInputStep } from './components/DomainInputStep';
import { InstructionsStep } from './components/InstructionsStep';
import { ApiKeyInputStep } from './components/ApiKeyInputStep';
import { CourseCustomizationStep } from './components/CourseCustomizationStep';
import { InitializingScreen } from './components/SetupLoadingScreen';
import { PhoneNumberInputStep } from './components/PhoneNumberInputStep';
import { SmsVerificationStep } from './components/SmsVerificationStep';

const BACKEND_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

const WIZARD_STEPS = {
  PHONE_INPUT: 'phone_input',
  SMS_VERIFICATION: 'sms_verification',
  DOMAIN: 'domain',
  INSTRUCTIONS: 'instructions',
  API_KEY: 'api_key',
  CUSTOMIZATION: 'customization'
};

export default function SetupWizard() {
  const [isGoogleUser, setIsGoogleUser] = useState(false);
  const [needsPhoneVerification, setNeedsPhoneVerification] = useState(false);
  const [currentStep, setCurrentStep] = useState(WIZARD_STEPS.DOMAIN);
  const [wizardData, setWizardData] = useState({
    canvasUrl: '',
    canvasApiKey: '',
    institutionName: '',
    phoneNumber: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [initializing, setInitializing] = useState(true);
  const [initializationMessage, setInitializationMessage] = useState('Checking your account...');
  const [finalizingSetup, setFinalizingSetup] = useState(false);

  const { user, setupStatus, setupLoading, checkUserSetupStatus, isInitialized, setSkipAutoSetupCheck, logout } = useAuth();
  const { refreshSubscription } = useSubscription();
  const router = useRouter();

  // Handle logout
  const handleLogout = async () => {
    if (confirm('Are you sure you want to exit setup? You can complete this later from your account settings.')) {
      await logout();
      router.push('/login');
    }
  };

  // Disable automatic setup status checks while in the wizard
  useEffect(() => {
    // Skip auto setup checks when entering the wizard
    setSkipAutoSetupCheck(true);

    // Re-enable auto setup checks when leaving the wizard
    return () => {
      setSkipAutoSetupCheck(false);
    };
  }, [setSkipAutoSetupCheck]);

  // Check if user signed up with Google and needs phone verification
  useEffect(() => {
    if (user) {
      const googleProvider = user.providerData.find(p => p.providerId === 'google.com');
      const phoneProvider = user.providerData.find(p => p.providerId === 'phone');

      setIsGoogleUser(!!googleProvider);
      setNeedsPhoneVerification(!!googleProvider && !phoneProvider);

      // If Google user needs phone verification, start with phone input
      if (googleProvider && !phoneProvider) {
        setCurrentStep(WIZARD_STEPS.PHONE_INPUT);
      }
    }
  }, [user]);

  // Handle step navigation - Define these BEFORE using them in callbacks
  const goToNextStep = () => {
    switch (currentStep) {
      case WIZARD_STEPS.PHONE_INPUT:
        setCurrentStep(WIZARD_STEPS.SMS_VERIFICATION);
        break;
      case WIZARD_STEPS.SMS_VERIFICATION:
        setCurrentStep(WIZARD_STEPS.DOMAIN);
        break;
      case WIZARD_STEPS.DOMAIN:
        setCurrentStep(WIZARD_STEPS.INSTRUCTIONS);
        break;
      case WIZARD_STEPS.INSTRUCTIONS:
        setCurrentStep(WIZARD_STEPS.API_KEY);
        break;
      case WIZARD_STEPS.API_KEY:
        setCurrentStep(WIZARD_STEPS.CUSTOMIZATION);
        break;
      case WIZARD_STEPS.CUSTOMIZATION:
        // This will be handled by the customization step component
        break;
    }
  };

  const goToPreviousStep = useCallback(() => {
    switch (currentStep) {
      case WIZARD_STEPS.SMS_VERIFICATION:
        setCurrentStep(WIZARD_STEPS.PHONE_INPUT);
        break;
      case WIZARD_STEPS.DOMAIN:
        if (needsPhoneVerification) {
          setCurrentStep(WIZARD_STEPS.SMS_VERIFICATION);
        }
        break;
      case WIZARD_STEPS.INSTRUCTIONS:
        setCurrentStep(WIZARD_STEPS.DOMAIN);
        break;
      case WIZARD_STEPS.API_KEY:
        setCurrentStep(WIZARD_STEPS.INSTRUCTIONS);
        break;
      case WIZARD_STEPS.CUSTOMIZATION:
        setCurrentStep(WIZARD_STEPS.API_KEY);
        break;
    }
  }, [currentStep, needsPhoneVerification]);

  // Redirect if user is not authenticated or has already completed setup
  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    if (!user) {
      router.push('/login?redirect=/setup-wizard');
    }
  }, [isInitialized, user, router]);

  useEffect(() => {
    if (!user || !isInitialized) {
      return;
    }

    if (setupLoading) {
      setInitializing(true);
      setInitializationMessage(finalizingSetup ? 'Finalizing your setup...' : 'Checking your account setup...');
      return;
    }

    if (setupStatus?.isSetupComplete) {
      setError('');
      setInitializationMessage('Setup complete! Starting your free trial...');

      // Initialize free trial and check school before redirecting
      const initializeTrialAndRedirect = async () => {
        try {
          const auth = getAuth();
          const currentUser = auth.currentUser;

          if (!currentUser) {
            console.error('❌ No Firebase user found');
            router.push('/waitlist');
            return;
          }

          const token = await currentUser.getIdToken();

          // Step 1: Initialize free trial (14 days Ultimate + 250 tokens)

          // Check for referral session in localStorage
          let referralData = {};
          if (typeof window !== 'undefined') {
            const referralSession = localStorage.getItem('referral_session');
            if (referralSession) {
              try {
                const parsed = JSON.parse(referralSession);
                referralData = {
                  referralCode: parsed.code,
                  sessionId: parsed.sessionId
                };
              } catch (e) {
                console.error('Failed to parse referral session:', e);
              }
            }
          }

          try {
            const trialResponse = await fetch(`${BACKEND_URL}/api/free-trial/initialize`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify(referralData)
            });

            if (trialResponse.ok) {
              const trialData = await trialResponse.json();

              // Clear referral session from localStorage after successful processing
              if (typeof window !== 'undefined' && localStorage.getItem('referral_session')) {
                localStorage.removeItem('referral_session');
              }

              // Refresh subscription context to load the new trial
              await refreshSubscription();
            } else {
              // Trial might already exist, that's okay - continue

              // Still try to clear referral session even if trial failed
              if (typeof window !== 'undefined' && localStorage.getItem('referral_session')) {
                localStorage.removeItem('referral_session');
              }

              // Still refresh in case trial already exists
              await refreshSubscription();
            }
          } catch (trialError) {
            console.error('⚠️ Error initializing free trial (continuing anyway):', trialError);
            // Still try to refresh subscription
            try {
              await refreshSubscription();
            } catch (refreshError) {
              console.error('⚠️ Error refreshing subscription:', refreshError);
            }
          }

          // Step 2: Check school access
          setInitializationMessage('Checking your school...');
          const response = await fetch(`${BACKEND_URL}/api/school/check-access`, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });


          if (response.ok) {
            const data = await response.json();

            if (data.isBelhaven === true) {
              // Belhaven user - go to dashboard
              router.push('/dashboard');
            } else {
              // Non-Belhaven user - go to waitlist
              router.push('/waitlist');
            }
          } else {
            // Can't verify - send to waitlist
            const errorText = await response.text();
            router.push('/waitlist');
          }
        } catch (error) {
          console.error('❌ Error during setup completion:', error);
          // Error - send to waitlist
          router.push('/waitlist');
        }
      };

      const redirectTimer = setTimeout(() => {
        initializeTrialAndRedirect();
      }, 800);
      return () => clearTimeout(redirectTimer);
    }

    if (setupStatus === null) {
      setInitializing(true);
      setInitializationMessage('Checking your account setup...');
      return;
    }

    if (setupStatus?.error) {
      setError(setupStatus.error);
    }

    setFinalizingSetup(false);
    setInitializationMessage('Ready to set up your account!');
    const readyTimer = setTimeout(() => {
      setInitializing(false);
    }, 300);

    return () => clearTimeout(readyTimer);
  }, [user, isInitialized, setupLoading, setupStatus, router, finalizingSetup, refreshSubscription]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      // Allow users to go back with Escape key
      if (currentStep !== WIZARD_STEPS.DOMAIN) {
        goToPreviousStep();
      }
    }
  }, [currentStep, goToPreviousStep]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Update wizard data
  const updateWizardData = (field, value) => {
    setWizardData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Finalize setup by refreshing context status before redirecting
  const finalizeSetupAndRedirect = useCallback(async () => {
    if (finalizingSetup) {
      return;
    }

    if (typeof checkUserSetupStatus !== 'function') {
      router.push('/dashboard');
      return;
    }

    setError('');
    setFinalizingSetup(true);
    setInitializationMessage('Finalizing your setup...');
    setInitializing(true);

    try {
      const status = await checkUserSetupStatus();
      if (!status || status.isSetupComplete !== true) {
        setFinalizingSetup(false);
        setInitializing(false);
        setError(status?.error || 'We could not verify your setup. Please try again.');
      }
    } catch (error) {
      console.error('Error verifying setup completion:', error);
      setFinalizingSetup(false);
      setInitializing(false);
      setError(error.message || 'Failed to verify your setup. Please try again.');
    }
  }, [checkUserSetupStatus, router, finalizingSetup]);

  // Complete wizard and redirect to dashboard or waitlist
  const completeWizard = async () => {

    try {
      if (!user) {
        console.error('❌ No user found');
        return;
      }

      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/school/check-access`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });


      if (response.ok) {
        const data = await response.json();

        if (data.isBelhaven) {
          // Belhaven user - proceed with normal setup completion
          finalizeSetupAndRedirect();
        } else {
          // Non-Belhaven user - redirect to waitlist page
          router.push('/waitlist');
        }
      } else {
        console.error('❌ Failed to check school access');
        router.push('/waitlist');
      }
    } catch (error) {
      console.error('❌ Error checking school:', error);
      router.push('/waitlist');
    }
  };

  // Handle API key completion - redirect to dashboard or waitlist
  const handleApiKeyComplete = async () => {

    try {
      if (!user) {
        console.error('❌ No user found');
        return;
      }

      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/school/check-access`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });


      if (response.ok) {
        const data = await response.json();

        if (data.isBelhaven) {
          // Belhaven user - proceed with normal setup completion
          finalizeSetupAndRedirect();
        } else {
          // Non-Belhaven user - redirect to waitlist page
          router.push('/waitlist');
        }
      } else {
        console.error('❌ Failed to check school access');
        router.push('/waitlist');
      }
    } catch (error) {
      console.error('❌ Error checking school:', error);
      router.push('/waitlist');
    }
  };

  // Get current step number for progress indicator
  const getCurrentStepNumber = () => {
    const baseSteps = needsPhoneVerification ? 2 : 0; // Add 2 steps for phone verification

    switch (currentStep) {
      case WIZARD_STEPS.PHONE_INPUT:
        return 1;
      case WIZARD_STEPS.SMS_VERIFICATION:
        return 2;
      case WIZARD_STEPS.DOMAIN:
        return baseSteps + 1;
      case WIZARD_STEPS.INSTRUCTIONS:
        return baseSteps + 2;
      case WIZARD_STEPS.API_KEY:
        return baseSteps + 3;
      case WIZARD_STEPS.CUSTOMIZATION:
        return baseSteps + 4;
      default:
        return 1;
    }
  };

  // Get total steps based on whether phone verification is needed
  const getTotalSteps = () => {
    return needsPhoneVerification ? 6 : 4;
  };

  // Show loading screen while checking authentication or setup status
  if (!user || initializing) {
    return (
      <InitializingScreen
        message={!user ? 'Checking authentication...' : initializationMessage}
      />
    );
  }

  // Determine container width based on current step
  const getContainerClass = () => {
    switch (currentStep) {
      case WIZARD_STEPS.INSTRUCTIONS:
      case WIZARD_STEPS.CUSTOMIZATION:
        return "max-w-7xl mx-auto px-6 py-16"; // Full width for content-heavy steps
      default:
        return "max-w-2xl mx-auto px-6 py-16"; // Narrow for simple steps
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      {/* Logout Button - Top Right */}
      <div className="absolute top-6 right-6">
        <button
          onClick={handleLogout}
          className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors duration-200 px-4 py-2 rounded-lg hover:bg-[var(--muted)]"
        >
          Exit Setup
        </button>
      </div>

      {/* Dynamic container based on step */}
      <div className={getContainerClass()} role="main" aria-labelledby="wizard-title">
        {/* Conditional Header - Show welcome on first step */}
        {(currentStep === WIZARD_STEPS.PHONE_INPUT || currentStep === WIZARD_STEPS.DOMAIN) && (
          <div className="text-center mb-16">
            <h1 id="wizard-title" className="text-4xl font-light text-[var(--text-primary)] mb-3 tracking-tight">
              Welcome to Glide
            </h1>
            <p className="text-xl text-[var(--text-secondary)] font-light leading-relaxed">
              {currentStep === WIZARD_STEPS.PHONE_INPUT
                ? "Let's verify your phone number first"
                : "Let's connect your Canvas account in just a few steps"}
            </p>
          </div>
        )}

        {/* Progress Indicator */}
        <WizardProgressIndicator
          currentStep={getCurrentStepNumber()}
          totalSteps={getTotalSteps()}
        />

        {/* Error Display - Apple style */}
        {error && (
          <div className="mb-8">
            <div className="bg-red-50 border border-red-100 rounded-2xl p-6">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center">
                    <span className="text-red-600 text-sm">!</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-red-800 font-medium mb-1">Something went wrong</h3>
                  <p className="text-red-700 text-sm leading-relaxed">{error}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step Content */}
        <div className="relative" role="region" aria-live="polite" aria-label="Setup wizard step content">
          {currentStep === WIZARD_STEPS.PHONE_INPUT && (
            <PhoneNumberInputStep
              phoneNumber={wizardData.phoneNumber}
              onPhoneNumberChange={(phone) => updateWizardData('phoneNumber', phone)}
              onNext={goToNextStep}
              loading={loading}
              setLoading={setLoading}
              setError={setError}
            />
          )}

          {currentStep === WIZARD_STEPS.SMS_VERIFICATION && (
            <SmsVerificationStep
              phoneNumber={wizardData.phoneNumber}
              onVerified={goToNextStep}
              onBack={goToPreviousStep}
              isGoogleUser={isGoogleUser}
            />
          )}

          {currentStep === WIZARD_STEPS.DOMAIN && (
            <DomainInputStep
              canvasUrl={wizardData.canvasUrl}
              onUrlChange={(url) => updateWizardData('canvasUrl', url)}
              institutionName={wizardData.institutionName}
              onInstitutionNameChange={(name) => updateWizardData('institutionName', name)}
              onNext={goToNextStep}
              loading={loading}
              setLoading={setLoading}
              setError={setError}
            />
          )}

          {currentStep === WIZARD_STEPS.INSTRUCTIONS && (
            <InstructionsStep
              canvasUrl={wizardData.canvasUrl}
              onNext={goToNextStep}
              onBack={goToPreviousStep}
            />
          )}

          {currentStep === WIZARD_STEPS.API_KEY && (
            <ApiKeyInputStep
              canvasUrl={wizardData.canvasUrl}
              canvasApiKey={wizardData.canvasApiKey}
              institutionName={wizardData.institutionName}
              onApiKeyChange={(key) => updateWizardData('canvasApiKey', key)}
              onBack={goToPreviousStep}
              onComplete={handleApiKeyComplete}
              loading={loading}
              setLoading={setLoading}
              setError={setError}
            />
          )}

          {currentStep === WIZARD_STEPS.CUSTOMIZATION && (
            <CourseCustomizationStep
              canvasUrl={wizardData.canvasUrl}
              canvasApiKey={wizardData.canvasApiKey}
              onNext={completeWizard}
              onBack={goToPreviousStep}
            />
          )}
        </div>
      </div>
    </div>
  );
}
