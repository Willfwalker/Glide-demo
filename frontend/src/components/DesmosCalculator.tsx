'use client';

import React, { useEffect, useRef, useState } from 'react';

// Declare Desmos types for TypeScript
declare global {
  interface Window {
    Desmos: {
      GraphingCalculator: (element: HTMLElement, options?: any) => any;
    };
  }
}

export const GraphingCalculator: React.FC = () => {
  const calculatorRef = useRef<HTMLDivElement>(null);
  const calculatorInstance = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load Desmos API
  useEffect(() => {
    const loadDesmos = () => {
      if (window.Desmos) {
        initializeCalculator();
        return;
      }

      // Load Desmos API script
      const script = document.createElement('script');
      script.src = 'https://www.desmos.com/api/v1.11/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6';
      script.async = true;
      script.onload = () => {
        initializeCalculator();
      };
      script.onerror = () => {
        console.error('Failed to load Desmos API');
      };
      document.head.appendChild(script);
    };

    const initializeCalculator = () => {
      if (calculatorRef.current && window.Desmos) {
        try {
          // Initialize Desmos calculator
          calculatorInstance.current = window.Desmos.GraphingCalculator(calculatorRef.current, {
            keypad: true,
            expressions: true,
            settingsMenu: true,
            zoomButtons: true,
            expressionsTopbar: true,
          });

          setIsLoaded(true);
        } catch (error) {
          console.error('Error initializing Desmos calculator:', error);
        }
      }
    };

    loadDesmos();

    // Cleanup on unmount
    return () => {
      if (calculatorInstance.current) {
        try {
          calculatorInstance.current.destroy();
          calculatorInstance.current = null;
        } catch (error) {
          console.error('Error cleaning up Desmos calculator:', error);
        }
      }
    };
  }, []);

  return (
    <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] overflow-hidden h-full flex flex-col">
      {/* Graph Area */}
      <div className="flex-1 relative bg-[var(--card)]">
        <div
          ref={calculatorRef}
          className="w-full h-full"
          style={{ minHeight: '600px' }}
        />
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--lighter-grey)]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-2"></div>
              <p className="text-[var(--text-secondary)]">Loading Desmos Calculator...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
