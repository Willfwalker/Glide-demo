'use client';

/**
 * StepIndicator Component - Minimalist pill design with Apple-inspired aesthetics
 * Standardized component for all AI tools in the study center
 * Clean, sophisticated design with smooth animations
 */

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Step {
  number: number;
  label: string;
  shortLabel?: string; // For mobile display
  helper?: string;
}

interface StepIndicatorProps {
  currentStep: number;
  steps: Step[];
  className?: string;
}

function StepIndicatorContent({ currentStep, steps }: { currentStep: number; steps: Step[] }) {
  const currentIndex = steps.findIndex((step) => step.number === currentStep);
  const safeIndex = currentIndex === -1 ? 0 : currentIndex;
  const current = steps[safeIndex];

  return (
    <div className="max-w-6xl mx-auto px-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-3">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--text-tertiary)]">
              Step {currentStep} of {steps.length}
            </p>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              {current?.label || `Step ${currentStep}`}
            </h3>
          </div>
          {current?.helper && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--text-tertiary)]">
                Tip
              </span>
              <span>{current.helper}</span>
            </div>
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto sm:overflow-visible scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            {steps.map((step) => {
              const isCompleted = step.number < currentStep;
              const isCurrent = step.number === currentStep;
              const isUpcoming = step.number > currentStep;

              return (
                <div key={step.number} className="flex-1 min-w-[160px] sm:min-w-0">
                  <div
                    className={cn(
                      "flex w-full items-center gap-2 rounded-full border px-3 sm:px-4 py-2",
                      "transition-all duration-300",
                      isCompleted && "bg-[var(--glide-blue-10)] border-[var(--glide-blue-20)] text-[var(--glide-blue)]",
                      isCurrent && "bg-[var(--glide-blue)] text-white border-transparent shadow-md ring-1 ring-[var(--glide-blue-20)]",
                      isUpcoming && "bg-[var(--muted)]/60 border-[var(--border)] text-[var(--text-secondary)]"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                        isCompleted && "bg-[var(--glide-blue)] text-white",
                        isCurrent && "bg-white/15 text-white",
                        isUpcoming && "bg-[var(--card)] text-[var(--text-tertiary)] border border-[var(--border)]"
                      )}
                    >
                      {isCompleted ? <Check className="w-4 h-4" strokeWidth={3} /> : step.number}
                    </span>
                    <span className="text-sm font-medium whitespace-nowrap">
                      <span className="hidden sm:inline">{step.label}</span>
                      <span className="sm:hidden">{step.shortLabel || step.label}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StepIndicator({ currentStep, steps, className = '' }: StepIndicatorProps) {
  return (
    <div className={cn("mb-8 sm:mb-12", className)}>
      <StepIndicatorContent currentStep={currentStep} steps={steps} />
    </div>
  );
}

/**
 * CompactStepIndicator - Minimalist pill design (same as StepIndicator)
 * Uses the same clean Apple-inspired aesthetics
 */
interface CompactStepIndicatorProps {
  currentStep: number;
  steps: Step[];
  className?: string;
}

export function CompactStepIndicator({ currentStep, steps, className = '' }: CompactStepIndicatorProps) {
  return (
    <div className={cn("mt-6 sm:mt-8 mb-6 sm:mb-10", className)}>
      <StepIndicatorContent currentStep={currentStep} steps={steps} />
    </div>
  );
}
