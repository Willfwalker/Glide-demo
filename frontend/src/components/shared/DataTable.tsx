'use client';

import React from 'react';
import { CourseHeader } from './CourseHeader';
import { CourseTabSlider } from '../CourseTabSlider';
import { SearchAndFilter } from './SearchAndFilter';

// Helper to safely extract children from ReactElement
const getReactElementChildren = (element: React.ReactNode): React.ReactNode => {
  if (React.isValidElement(element) && element.props) {
    return (element.props as {children?: React.ReactNode}).children;
  }
  return element;
};

export interface TableColumn {
  key: string;
  label: string;
  className?: string;
  width?: string; // e.g., "200px", "20%", "auto"
  minWidth?: string; // e.g., "150px"
}

export interface TableRow {
  id: string | number;
  [key: string]: React.ReactNode | unknown;
}

// Header configuration for enhanced DataTable
export interface DataTableHeader {
  title: string;
  subtitle?: string;
  customColor?: string;
  grade?: number | null;
  actionButton?: {
    label: string;
    onClick: () => void;
  };
  refreshButton?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
  };
  iconButton?: {
    icon: React.ReactNode;
    onClick: () => void;
    ariaLabel: string;
  };
  // For assignment pages
  isSubmitted?: boolean;
  statusText?: string;
}

// Tab configuration for enhanced DataTable
export interface DataTableTab {
  id: string;
  label: string;
}

// Search and filter configuration
export interface DataTableSearchFilter {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterValue?: string;
  onFilterChange?: (value: string) => void;
  filterOptions?: Array<{ value: string; label: string }>;
  sortValue?: string;
  onSortChange?: (value: string) => void;
  sortOptions?: Array<{ value: string; label: string }>;
  customButton?: {
    label: string;
    onClick: () => void;
  };
  customButtons?: Array<{
    label: string;
    onClick: () => void;
  }>;
}

interface DataTableProps {
  columns: TableColumn[];
  data: TableRow[];
  onRowClick?: (row: TableRow) => void;
  emptyMessage?: string;
  className?: string;
  blackBorders?: boolean;
  loading?: boolean;

  // Enhanced features (optional)
  header?: DataTableHeader;
  tabs?: {
    tabs: DataTableTab[];
    activeTab: string;
    onTabChange: (tabId: string) => void;
    customColor?: string;
  };
  searchFilter?: DataTableSearchFilter;
}

// Skeleton row component for loading state
function TableRowSkeleton({ columns }: { columns: TableColumn[] }) {
  return (
    <tr>
      {columns.map((column, index) => (
        <td key={column.key} className="px-3 sm:px-6 py-3 sm:py-5">
          <div
            className={`h-4 shimmer rounded ${
              index === 0 ? 'w-3/4' : 'w-1/2'
            }`}
          />
        </td>
      ))}
    </tr>
  );
}

export function DataTable({
  columns,
  data,
  onRowClick,
  emptyMessage = "No data available",
  className = "",
  blackBorders = false,
  loading = false,
  header,
  tabs,
  searchFilter
}: DataTableProps) {
  return (
    <div className={className}>
      {/* Optional Header */}
      {header && (
        <CourseHeader
          title={header.title}
          subtitle={header.subtitle}
          customColor={header.customColor}
          grade={header.grade}
          actionButton={header.actionButton}
          refreshButton={header.refreshButton}
          iconButton={header.iconButton}
          isSubmitted={header.isSubmitted}
          statusText={header.statusText}
        />
      )}

      {/* Content Container */}
      <div className={`${header ? 'course-table-container rounded-b-lg shadow-lg overflow-hidden' : ''}`}>
        {/* Optional Tab Slider */}
        {tabs && (
          <CourseTabSlider
            tabs={tabs.tabs}
            activeTab={tabs.activeTab}
            onTabChange={tabs.onTabChange}
            customColor={tabs.customColor}
          />
        )}

        {/* Content Area */}
        <div className={tabs ? 'p-4 sm:p-8' : ''}>
          {/* Optional Search and Filter */}
          {searchFilter && (
            <SearchAndFilter
              searchValue={searchFilter.searchValue}
              onSearchChange={searchFilter.onSearchChange}
              searchPlaceholder={searchFilter.searchPlaceholder}
              filterValue={searchFilter.filterValue}
              onFilterChange={searchFilter.onFilterChange}
              filterOptions={searchFilter.filterOptions}
              sortValue={searchFilter.sortValue}
              onSortChange={searchFilter.onSortChange}
              sortOptions={searchFilter.sortOptions}
              showSort={!!searchFilter.sortOptions && searchFilter.sortOptions.length > 0}
              customButton={searchFilter.customButton}
              customButtons={searchFilter.customButtons}
            />
          )}

          {/* Table */}
          <div className={`overflow-x-auto ${searchFilter ? 'pl-2 pr-2 sm:pl-4 sm:pr-4' : ''}`}>
            <table className="course-table w-full min-w-full">
              {/* Hide table headers on mobile when using card layout */}
              <thead className="hidden sm:table-header-group">
                <tr className={`${columns.some(col => col.label) ? (blackBorders ? 'border-b border-black' : 'border-b border-[var(--border)]') : ''}`}>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className={`px-3 sm:px-6 py-2 sm:py-3 text-left text-sm sm:text-base text-[var(--secondary-color)] font-normal leading-tight ${column.className || ''}`}
                      style={{
                        width: column.width,
                        minWidth: column.minWidth
                      }}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  // Loading skeleton rows
                  [...Array(5)].map((_, i) => (
                    <TableRowSkeleton key={`skeleton-${i}`} columns={columns} />
                  ))
                ) : data.length > 0 ? (
                  data.map((row) => {
                    // Check if this is a month divider row
                    const isMonthDivider = row._isMonthDivider;
                    // Check if this is the last assignment in its month

                    return (
                      <tr
                        key={row.id}
                        className={`course-table-row ${
                          isMonthDivider
                            ? 'course-table-month'
                            : `${blackBorders ? 'sm:border-b sm:border-black' : 'sm:border-b sm:border-[var(--border)]'} hover:bg-[var(--muted)] ${onRowClick ? 'cursor-pointer active:bg-[var(--muted)]' : ''}`
                        }`}
                        onClick={() => !isMonthDivider && onRowClick?.(row)}
                      >
                        {isMonthDivider ? (
                          // Month divider spans all columns
                          <td colSpan={columns.length} className="px-0 py-0">
                            {React.isValidElement(row.content) ? row.content : React.isValidElement(row.title) ? row.title : String(row.content || row.title || '')}
                          </td>
                        ) : row.content ? (
                          // Timeline item with single content column
                          <td colSpan={columns.length} className="px-0 py-0">
                            {React.isValidElement(row.content) ? row.content : String(row.content || '')}
                          </td>
                        ) : row._assignment ? (
                          // Assignment row with mobile card layout
                          <>
                            {/* Mobile: Single column with card layout */}
                            <td colSpan={columns.length} className="sm:hidden px-0 py-0">
                              <div className="bg-[var(--card)] border-b border-[var(--border)] p-4 active:bg-[var(--muted)]">
                                {/* Title and type badge */}
                                <div className="mb-2.5">
                                  <div className="flex items-start gap-2 mb-1.5">
                                    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded ${
                                      row._isQuiz
                                        ? 'bg-purple-100 text-purple-700 dark:text-purple-300'
                                        : 'bg-blue-100 text-blue-700'
                                    }`}>
                                      {row._isQuiz ? 'QUIZ' : 'ASSGN'}
                                    </span>
                                    <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug flex-1">
                                      {(row._assignment as {name?: string})?.name || 'Unknown Assignment'}
                                    </h3>
                                  </div>
                                </div>

                                {/* Metadata row */}
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                    <span className="flex items-center gap-1">
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                      </svg>
                                      {getReactElementChildren(row.dueDate as React.ReactNode) || String(row.dueDate || 'No due date')}
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                      </svg>
                                      {getReactElementChildren(row.grade as React.ReactNode) || String(row.grade || '--')}
                                    </span>
                                  </div>

                                  {/* Status */}
                                  {(row.status as React.ReactNode) && (
                                    <span className="font-semibold text-xs">
                                      {row.status as React.ReactNode}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Desktop: Regular table columns */}
                            {columns.map((column) => {
                              const cellValue = row[column.key];
                              return (
                                <td key={column.key} className="hidden sm:table-cell px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">
                                  {React.isValidElement(cellValue) ? cellValue : String(cellValue || '')}
                                </td>
                              );
                            })}
                          </>
                        ) : row._discussion ? (
                          // Discussion row with mobile card layout
                          <>
                            {/* Mobile: Card layout for discussions */}
                            <td colSpan={columns.length} className="sm:hidden px-0 py-0">
                              <div className="bg-[var(--card)] border-b border-[var(--border)] p-4 active:bg-[var(--muted)]">
                                {/* Title and preview */}
                                <div className="mb-2.5">
                                  <h3 className="font-semibold text-base text-[var(--text-primary)] leading-snug mb-1">
                                    {(row._discussion as {title?: string})?.title || 'Untitled Discussion'}
                                  </h3>
                                  {(row._discussion as {message?: string})?.message && (
                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                                      {row.title && React.isValidElement(row.title) ?
                                        // @ts-expect-error - Complex nested ReactElement type
                                        (row.title as React.ReactElement)?.props?.children?.[1]?.props?.children :
                                        ''}
                                    </p>
                                  )}
                                </div>

                                {/* Metadata row */}
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                                    <span className="flex items-center gap-1">
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                      </svg>
                                      {getReactElementChildren(row.replies as React.ReactNode) || String(row.replies || '0')}
                                    </span>
                                    {(row.dueDate as React.ReactNode) && (
                                      <span className="flex items-center gap-1">
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        {getReactElementChildren(row.dueDate as React.ReactNode) || String(row.dueDate || 'No due date')}
                                      </span>
                                    )}
                                  </div>

                                  {/* Status badge */}
                                  {(row.status as React.ReactNode) && (
                                    <span className="font-semibold text-xs">
                                      {row.status as React.ReactNode}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Desktop: Regular table columns */}
                            {columns.map((column) => {
                              const cellValue = row[column.key];
                              return (
                                <td key={column.key} className="hidden sm:table-cell px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">
                                  {React.isValidElement(cellValue) ? cellValue : String(cellValue || '')}
                                </td>
                              );
                            })}
                          </>
                        ) : (
                          // Regular row
                          columns.map((column) => {
                            const cellValue = row[column.key];
                            return (
                              <td key={column.key} className="px-3 sm:px-6 py-3 sm:py-5 text-sm sm:text-base">
                                {React.isValidElement(cellValue) ? cellValue : String(cellValue || '')}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="px-3 sm:px-6 py-6 sm:py-8 text-center text-xs sm:text-sm text-[var(--text-primary)] leading-tight"
                    >
                      {emptyMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
