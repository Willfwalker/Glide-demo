'use client';

import React from 'react';

export interface SegmentedControlOption {
  value: string;
  label: string;
  shortLabel?: string;
  desc?: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  columns?: 2 | 3 | 4 | 5;
  mobileColumns?: 2 | 3 | 4;
  showDescription?: boolean;
  className?: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  columns = 4,
  mobileColumns = 2,
  showDescription = false,
  className = ''
}: SegmentedControlProps) {
  // Calculate position for sliding indicator
  const getDesktopPosition = () => {
    const index = options.findIndex(opt => opt.value === value);
    if (index === -1) return { left: '4px', width: `calc(${100 / columns}% - 8px)` };
    
    return {
      left: `calc(${(index * 100) / columns}% + 4px)`,
      width: `calc(${100 / columns}% - 8px)`
    };
  };

  const getMobilePosition = () => {
    const index = options.findIndex(opt => opt.value === value);
    if (index === -1) return { top: '4px', left: '4px', width: `calc(${100 / mobileColumns}% - 8px)`, height: `calc(${100 / Math.ceil(options.length / mobileColumns)}% - 8px)` };
    
    const row = Math.floor(index / mobileColumns);
    const col = index % mobileColumns;
    
    return {
      top: `calc(${(row * 100) / Math.ceil(options.length / mobileColumns)}% + 4px)`,
      left: `calc(${(col * 100) / mobileColumns}% + 4px)`,
      width: `calc(${100 / mobileColumns}% - 8px)`,
      height: `calc(${100 / Math.ceil(options.length / mobileColumns)}% - 8px)`
    };
  };

  const desktopPosition = getDesktopPosition();
  const mobilePosition = getMobilePosition();

  const selectedOption = options.find(opt => opt.value === value);

  // Map columns to Tailwind classes (Tailwind doesn't support dynamic class names)
  const getGridClasses = () => {
    const mobileClass = mobileColumns === 2 ? 'grid-cols-2' :
                        mobileColumns === 3 ? 'grid-cols-3' : 'grid-cols-4';
    const desktopClass = columns === 2 ? 'sm:grid-cols-2' :
                         columns === 3 ? 'sm:grid-cols-3' :
                         columns === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5';
    return `grid ${mobileClass} ${desktopClass} gap-1 relative`;
  };

  return (
    <div className={className}>
      <div className="relative bg-[var(--muted)] rounded-lg p-1">
        <div className={getGridClasses()}>
          {/* Sliding background indicator - Desktop */}
          <div
            className="hidden sm:block absolute top-1 bottom-1 bg-[var(--card)] rounded-md shadow-sm transition-all duration-300 ease-out"
            style={desktopPosition}
          />
          
          {/* Sliding background indicator - Mobile */}
          <div
            className="sm:hidden absolute bg-[var(--card)] rounded-md shadow-sm transition-all duration-300 ease-out"
            style={mobilePosition}
          />

          {options.map((option) => (
            <button
              key={option.value}
              onClick={() => onChange(option.value)}
              className={`relative z-10 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-300 cursor-pointer ${
                value === option.value
                  ? 'text-[var(--glide-blue)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="hidden sm:inline">{option.label}</span>
              <span className="sm:hidden">{option.shortLabel || option.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Description text below segmented control */}
      {showDescription && selectedOption?.desc && (
        <p className="text-xs sm:text-sm text-[var(--secondary-color)] mt-3 text-center">
          {selectedOption.desc}
        </p>
      )}
    </div>
  );
}

