'use client';

import React from 'react';
import { Search, X, ChevronDown, ArrowUpDown } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

export interface SearchAndFilterProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterValue?: string;
  onFilterChange?: (value: string) => void;
  filterOptions?: FilterOption[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  sortOptions?: FilterOption[];
  showSearch?: boolean;
  showFilter?: boolean;
  showSort?: boolean;
  className?: string;
  customButton?: {
    label: string;
    onClick: () => void;
  };
  customButtons?: Array<{
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'outline';
    icon?: React.ReactNode;
  }>;
}

export function SearchAndFilter({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  filterValue,
  onFilterChange,
  filterOptions = [],
  sortValue,
  onSortChange,
  sortOptions = [],
  showSearch = true,
  showFilter = true,
  showSort = false,
  className = "",
  customButton,
  customButtons
}: SearchAndFilterProps) {
  const hasSearchValue = searchValue.length > 0;
  const hasFilterOptions = filterOptions.length > 0;
  const hasSortOptions = sortOptions.length > 0;
  const hasCustomButtons = Boolean(customButtons && customButtons.length > 0);

  const renderActionButtons = (isMobile: boolean) => {
    if (hasCustomButtons) {
      return customButtons!.map((button, index) => (
        <button
          key={index}
          type="button"
          onClick={button.onClick}
          className={`rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-offset-2 transition-colors cursor-pointer touch-manipulation flex-shrink-0 flex items-center gap-1.5 ${
            isMobile ? 'px-3 py-2' : 'px-4 py-1.5'
          } ${
            button.variant === 'outline'
              ? 'border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--muted)] hover:text-[var(--text-primary)]'
              : 'course-action-primary bg-[var(--glide-blue)] text-white hover:bg-[var(--glide-blue)]/90'
          }`}
        >
          {button.icon}
          {button.label}
        </button>
      ));
    }

    if (customButton) {
      return (
        <button
          type="button"
          onClick={customButton.onClick}
          className={`course-action-primary bg-[var(--glide-blue)] text-white rounded-md text-sm font-medium hover:bg-[var(--glide-blue)]/90 focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:ring-offset-2 transition-colors cursor-pointer touch-manipulation flex-shrink-0 ${
            isMobile ? 'px-3 py-2' : 'px-4 py-1.5'
          }`}
        >
          {customButton.label}
        </button>
      );
    }

    return null;
  };

  return (
    <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0 mb-4 pl-0 sm:pl-4 ${className}`}>
      {/* Mobile: Search and Custom Buttons Side by Side */}
      <div className="flex items-center gap-2 w-full sm:hidden">
        {/* Search Bar - Apple style on mobile */}
        {showSearch && (
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-9 py-2.5 text-sm bg-[var(--card)] border border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent transition-all"
              style={{
                fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
                fontSize: '16px' // Prevents zoom on iOS
              }}
            />
            {hasSearchValue && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors touch-manipulation"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Custom Buttons - Mobile */}
        {renderActionButtons(true)}
      </div>

      {/* Desktop: Original Layout */}
      {/* Search Bar */}
      {showSearch && (
        <div className="relative w-56 hidden sm:block">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-10 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-[var(--card)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors"
          />
          {hasSearchValue && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] transition-colors touch-manipulation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Controls Container - Desktop */}
      <div className="hidden sm:flex flex-wrap items-center gap-4 w-auto justify-end">
        {/* Sort Dropdown - Hidden on mobile */}
        {showSort && hasSortOptions && onSortChange && sortValue !== undefined && (
          <div className="relative flex-shrink-0 hidden sm:block">
            <ArrowUpDown className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)]" />
            <select
              value={sortValue}
              onChange={(e) => onSortChange(e.target.value)}
              className="appearance-none bg-[var(--card)] border border-gray-300 dark:border-gray-600 rounded-md pl-10 pr-8 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors cursor-pointer min-w-0"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)] pointer-events-none" />
          </div>
        )}

        {/* Filter Dropdown - Hidden on mobile */}
        {showFilter && hasFilterOptions && onFilterChange && filterValue !== undefined && (
          <div className="relative flex-shrink-0 hidden sm:block">
            <select
              value={filterValue}
              onChange={(e) => onFilterChange(e.target.value)}
              className="appearance-none bg-[var(--card)] border border-gray-300 dark:border-gray-600 rounded-md px-3 py-1.5 pr-8 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--secondary-color)] focus:border-transparent transition-colors cursor-pointer min-w-0"
            >
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--secondary-color)] pointer-events-none" />
          </div>
        )}

        {/* Custom Buttons - Desktop */}
        {renderActionButtons(false)}
      </div>
    </div>
  );
}
