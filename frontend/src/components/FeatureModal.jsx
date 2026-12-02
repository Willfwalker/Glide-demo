'use client';

import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

const FeatureModal = ({ isOpen, onClose, feature }) => {
  const [isVisible, setIsVisible] = useState(false);

  // Close on ESC key and handle animations
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      // Small delay to trigger CSS transition
      setTimeout(() => setIsVisible(true), 10);
      window.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    } else {
      setIsVisible(false);
    }
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !feature) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ease-in ${isVisible ? 'opacity-100' : 'opacity-0'}`} />

      {/* Modal */}
      <div
        className="relative bg-[var(--nav-bg)] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-[var(--nav-border)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with gradient background */}
        <div className={`relative bg-gradient-to-br ${feature.gradient} p-8 overflow-hidden`}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-[var(--card)]/20 backdrop-blur-sm hover:bg-[var(--card)]/30 transition-all flex items-center justify-center group"
            aria-label="Close modal"
          >
            <X className="w-5 h-5 text-white group-hover:rotate-90 transition-transform duration-300" />
          </button>

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-[var(--card)]/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4 shadow-2xl">
              <feature.icon className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">{feature.title}</h2>
            {feature.available === false && (
              <div className="inline-flex items-center bg-orange-500/30 backdrop-blur-sm border border-orange-400/50 px-4 py-1.5 rounded-full">
                <span className="text-sm font-semibold text-white">Coming Soon</span>
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-8 overflow-y-auto max-h-[60vh]">
          <p className="text-[var(--text-secondary)] text-lg leading-relaxed mb-6">
            {feature.description}
          </p>

          {feature.details && (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
                Key Features
              </h3>
              <ul className="space-y-3">
                {feature.details.map((detail, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${feature.gradient} mt-2 flex-shrink-0`} />
                    <span className="text-[var(--text-secondary)]">{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {feature.available && (
            <div className="mt-8 pt-6 border-t border-[var(--nav-border)]">
              <p className="text-sm text-[var(--text-secondary)] text-center">
                Available now in your Glide dashboard
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeatureModal;
