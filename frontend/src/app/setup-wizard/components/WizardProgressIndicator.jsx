'use client';

/**
 * WizardProgressIndicator Component - Apple-inspired minimal progress indicator
 * Clean, sophisticated design with progressive disclosure
 */

import { Check } from 'lucide-react';

export function WizardProgressIndicator({ currentStep, totalSteps }) {
  const steps = [
    { number: 1, label: 'School Domain' },
    { number: 2, label: 'Instructions' },
    { number: 3, label: 'API Key' },
    { number: 4, label: 'Customization' }
  ];

  const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className="mb-12">
      {/* Main Progress Container */}
      <div className="max-w-md mx-auto">
        
        {/* Current Step Label */}
        <div className="text-center mb-8">
          <h3 className="text-lg font-medium text-[var(--primary-color)] mb-1">
            {steps[currentStep - 1]?.label}
          </h3>
          <p className="text-sm text-[var(--secondary-color)] font-normal">
            Step {currentStep} of {totalSteps}
          </p>
        </div>

        {/* Progress Track */}
        <div className="relative mb-6">
          {/* Background Track */}
          <div className="w-full h-2 bg-[var(--muted)] rounded-full overflow-hidden">
            {/* Progress Fill */}
            <div 
              className="h-full bg-[var(--glide-blue)] rounded-full transition-all duration-700 ease-out"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          
          {/* Step Indicators */}
          <div className="absolute top-0 w-full h-2 flex items-center justify-between">
            {steps.map((step) => (
              <div
                key={step.number}
                className={`relative flex items-center justify-center transition-all duration-300 ${
                  step.number === currentStep ? 'transform scale-125' : ''
                }`}
              >
                {/* Step Dot */}
                <div className={`w-3 h-3 rounded-full border-2 transition-all duration-300 ${
                  step.number < currentStep
                    ? 'bg-[var(--glide-blue)] border-[var(--glide-blue)]'
                    : step.number === currentStep
                    ? 'bg-[var(--card)] border-[var(--glide-blue)] shadow-sm'
                    : 'bg-[var(--card)] border-[var(--border)]'
                }`}>
                  {/* Check Mark for Completed Steps */}
                  {step.number < currentStep && (
                    <Check className="w-2 h-2 text-white absolute inset-0 m-auto" strokeWidth={3} />
                  )}
                  
                  {/* Current Step Indicator */}
                  {step.number === currentStep && (
                    <div className="absolute inset-0 rounded-full bg-[var(--glide-blue)] opacity-20 animate-pulse" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Step Labels - Minimal, Only Show All on Hover */}
        <div className="opacity-60 hover:opacity-100 transition-opacity duration-300">
          <div className="flex justify-between text-xs text-[var(--secondary-color)] font-medium">
            {steps.map((step) => (
              <span 
                key={step.number}
                className={`transition-all duration-300 ${
                  step.number === currentStep 
                    ? 'text-[var(--glide-blue)] font-semibold' 
                    : step.number < currentStep 
                    ? 'text-[var(--primary-color)]' 
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {step.number}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
