'use client';

import React, { useState, useEffect } from 'react';
import { ChevronDown, CheckCircle } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

export interface CustomDropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  id: string;
  openDropdown: string | null;
  setOpenDropdown: (id: string | null) => void;
}

export function CustomDropdown({ 
  options, 
  value, 
  onChange, 
  placeholder, 
  icon, 
  className = '', 
  id, 
  openDropdown, 
  setOpenDropdown 
}: CustomDropdownProps) {
  const isOpen = openDropdown === id;
  const selectedOption = options.find(option => option.value === value);
  const [dropdownPosition, setDropdownPosition] = useState<'left' | 'right'>('left');

  // Always align dropdown to the right edge of the button
  useEffect(() => {
    if (isOpen) {
      setDropdownPosition('right');
    }
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (isOpen && !target.closest('[data-dropdown-container]')) {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, setOpenDropdown]);

  return (
    <div className={`relative ${className}`} data-dropdown-container>
      <button
        type="button"
        onClick={() => setOpenDropdown(isOpen ? null : id)}
        className="flex items-center gap-2 pl-10 pr-3 py-2.5 md:py-3 border border-[var(--border)] rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none bg-[var(--card)] text-[var(--text-primary)] cursor-pointer transition-all whitespace-nowrap hover:bg-[var(--muted)] hover:border-[var(--border)] w-full"
        aria-label={placeholder || 'Select option'}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)]">
          {selectedOption?.icon || icon}
        </div>
        <span className="text-left flex-1 text-sm md:text-base truncate">
          {selectedOption?.label || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      {isOpen && (
        <div 
          className={`absolute top-full mt-2 bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] z-50 max-h-96 overflow-y-auto min-w-max max-w-sm ${
            dropdownPosition === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{
            maxWidth: 'calc(100vw - 2rem)',
            minWidth: '200px'
          }}
          role="listbox"
          aria-label="Options"
        >
          {options.map((option, index) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpenDropdown(null);
              }}
              className={`flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-[var(--muted)] transition-all cursor-pointer text-sm md:text-base ${
                index === 0 ? 'rounded-t-xl' : ''
              } ${
                index === options.length - 1 ? 'rounded-b-xl' : ''
              } ${
                option.value === value ? 'bg-blue-50 text-blue-700 hover:bg-blue-100' : 'text-[var(--text-primary)]'
              }`}
              role="option"
              aria-selected={option.value === value}
            >
              {option.icon && <span className="flex-shrink-0 text-[var(--text-secondary)]">{option.icon}</span>}
              <span className="flex-1 truncate">{option.label}</span>
              {option.value === value && <CheckCircle className="h-4 w-4 flex-shrink-0 text-blue-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
