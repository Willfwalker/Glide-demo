'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';

interface NotificationBannerProps {
  type: 'success' | 'error';
  message: string;
  onClose: () => void;
  autoHideDuration?: number; // in milliseconds, default 5000
}

export function NotificationBanner({
  type,
  message,
  onClose,
  autoHideDuration = 5000
}: NotificationBannerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    // Trigger entry animation
    const timer = setTimeout(() => setIsVisible(true), 10);

    // Auto-hide after duration
    const autoHideTimer = setTimeout(() => {
      handleClose();
    }, autoHideDuration);

    return () => {
      clearTimeout(timer);
      clearTimeout(autoHideTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoHideDuration]);

  const handleClose = () => {
    setIsLeaving(true);
    setTimeout(() => {
      onClose();
    }, 300); // Match animation duration
  };

  const bgColor = type === 'success'
    ? 'bg-green-50 border-green-200'
    : 'bg-red-50 border-red-200';

  const textColor = type === 'success'
    ? 'text-green-800'
    : 'text-red-800';

  const Icon = type === 'success' ? CheckCircle : XCircle;
  const iconColor = type === 'success' ? 'text-green-600' : 'text-red-600';

  return (
    <div
      className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-full mx-4 transition-all duration-300 ease-out ${
        isVisible && !isLeaving
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 -translate-y-4'
      }`}
    >
      <div className={`${bgColor} border rounded-lg shadow-lg p-4 flex items-start gap-3`}>
        <Icon className={`w-5 h-5 ${iconColor} flex-shrink-0 mt-0.5`} />
        <p className={`${textColor} flex-1 font-medium`}>{message}</p>
        <button
          onClick={handleClose}
          className={`${textColor} hover:opacity-70 transition-opacity flex-shrink-0`}
          aria-label="Close notification"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
