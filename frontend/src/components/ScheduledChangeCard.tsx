'use client';

import { Clock } from 'lucide-react';
import { useState } from 'react';

interface ScheduledChangeCardProps {
  scheduledChange: {
    newPlan: string;
    effectiveDate: Date;
  };
  onCancel: () => Promise<void>;
}

export function ScheduledChangeCard({ scheduledChange, onCancel }: ScheduledChangeCardProps) {
  const [canceling, setCanceling] = useState(false);

  const handleCancel = async () => {
    if (canceling) return;

    const confirmed = confirm('Cancel scheduled plan change? You will stay on your current plan.');
    if (!confirmed) return;

    try {
      setCanceling(true);
      await onCancel();
    } catch (error) {
      console.error('Failed to cancel scheduled change:', error);
      alert('Failed to cancel scheduled change. Please try again.');
    } finally {
      setCanceling(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const capitalize = (str: string) => {
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0">
            <Clock className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h4 className="font-medium text-gray-900">Plan change scheduled</h4>
            <p className="text-sm text-gray-600 mt-1">
              Your plan will change to <strong>{capitalize(scheduledChange.newPlan)}</strong> on{' '}
              <strong>{formatDate(scheduledChange.effectiveDate)}</strong>
            </p>
          </div>
        </div>
        <button
          onClick={handleCancel}
          disabled={canceling}
          className="text-sm text-blue-600 hover:text-blue-800 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {canceling ? 'Canceling...' : 'Cancel change'}
        </button>
      </div>
    </div>
  );
}
