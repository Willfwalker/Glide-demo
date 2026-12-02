'use client';

import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface StyledTableColumn {
  key: string;
  label: string;
  className?: string;
}

export interface StyledTableRow {
  id: string | number;
  [key: string]: React.ReactNode | unknown;
}

interface StyledDataTableProps {
  title?: string;
  columns: StyledTableColumn[];
  data: StyledTableRow[];
  onRowClick?: (row: StyledTableRow) => void;
  emptyMessage?: string;
  className?: string;
  loading?: boolean;
  bottomContent?: React.ReactNode;
  mobileCardRenderer?: (row: StyledTableRow) => React.ReactNode;
}

// Helper function to generate color from string (for course cards)
// Currently unused but kept for potential future use
// function stringToColor(str: string): string {
//   let hash = 0;
//   for (let i = 0; i < str.length; i++) {
//     hash = str.charCodeAt(i) + ((hash << 5) - hash);
//   }
//   const hue = hash % 360;
//   return `hsl(${hue}, 70%, 50%)`;
// }

export function StyledDataTable({
  title,
  columns,
  data,
  onRowClick,
  emptyMessage = "No data available",
  className = "",
  loading = false,
  bottomContent,
  mobileCardRenderer
}: StyledDataTableProps) {
  if (loading) {
    return (
      <div className={className}>
        {title && (
          <h1 className="text-3xl text-[var(--text-primary)] leading-tight mb-8 pt-4 pb-2 pl-5 font-bold hidden md:block">{title}</h1>
        )}
        {/* Desktop skeleton */}
        <div className="space-y-4 hidden md:block">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center space-x-4 py-4">
              {columns.map((_, colIndex) => (
                <div
                  key={colIndex}
                  className={`h-6 bg-[var(--muted)] rounded animate-pulse ${
                    colIndex === 0 ? 'w-24 h-8 rounded-full' : // First column (often pills)
                    colIndex === 1 ? 'w-32' : // Second column (often names)
                    colIndex === 2 ? 'w-40' : // Third column (often descriptions)
                    'w-16' // Other columns (often short values)
                  }`}
                ></div>
              ))}
            </div>
          ))}
        </div>
        {/* Mobile skeleton - Apple-style shimmer cards */}
        <div className="space-y-3 md:hidden">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-[var(--card)] rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex-1">
                  <div className="h-5 bg-[var(--muted)] rounded w-3/4 mb-2 animate-pulse"></div>
                  <div className="h-4 bg-[var(--muted)] rounded w-1/2 animate-pulse"></div>
                </div>
                <div className="h-10 w-10 bg-[var(--muted)] rounded-full animate-pulse"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      {title && (
        <h1 className="text-3xl text-[var(--text-primary)] leading-tight mb-8 pt-4 pb-2 pl-5 font-bold hidden md:block">{title}</h1>
      )}

      {/* Desktop Table View */}
      <div className="overflow-x-auto hidden md:block">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`px-6 py-3 text-left text-base text-[var(--secondary-color)] font-normal leading-tight ${column.className || ''}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.length > 0 ? (
              data.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-[var(--light-grey)] hover:bg-[var(--muted)] ${onRowClick ? 'cursor-pointer' : ''}`}
                  onClick={() => onRowClick?.(row)}
                >
                  {columns.map((column) => {
                    const cellValue = row[column.key];
                    return (
                      <td key={column.key} className="px-6 py-5">
                        {React.isValidElement(cellValue) ? cellValue : String(cellValue || '')}
                      </td>
                    );
                  })}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-6 py-8 text-center text-base text-[var(--text-primary)] leading-tight"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View - Apple Style */}
      <div className="md:hidden">
        {data.length > 0 ? (
          data.map((row, index) => {
            // Use custom renderer if provided, otherwise use default
            if (mobileCardRenderer) {
              return (
                <div key={row.id}>
                  {mobileCardRenderer(row)}
                  {/* Divider line between cards */}
                  {index < data.length - 1 && (
                    <div className="border-b border-[var(--border)] my-3" />
                  )}
                </div>
              );
            }

            // Default mobile card layout
            return (
              <div key={row.id}>
                <div
                  className={`bg-[var(--card)] rounded-2xl p-4 shadow-sm active:scale-[0.98] transition-transform duration-150 ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                  onClick={() => onRowClick?.(row)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0 pr-3">
                      {columns.map((column, index) => (
                        <div key={column.key} className={index === 0 ? 'mb-1' : 'mt-1'}>
                          {React.isValidElement(row[column.key])
                            ? row[column.key]
                            : String(row[column.key] || '')}
                        </div>
                      ))}
                    </div>
                    {onRowClick && (
                      <ChevronRight className="h-5 w-5 text-[var(--text-tertiary)] flex-shrink-0" />
                    )}
                  </div>
                </div>
                {/* Divider line between cards */}
                {index < data.length - 1 && (
                  <div className="border-b border-[var(--border)] my-3" />
                )}
              </div>
            );
          })
        ) : (
          <div className="text-center py-12 text-[var(--text-secondary)]">
            {emptyMessage}
          </div>
        )}
      </div>

      {bottomContent && (
        <div className="mt-6 md:mt-40">
          {bottomContent}
        </div>
      )}
    </div>
  );
}

// Helper function to create styled content with consistent formatting
export const createStyledContent = {
  // For pill-shaped content like course codes
  pill: (content: string, options?: { width?: string; borderColor?: string; backgroundColor?: string }) => {
    const { width = "w-55", borderColor = "border-gray-300 dark:border-gray-600", backgroundColor = "bg-transparent" } = options || {};
    return (
      <div className={`inline-flex items-center justify-center ${width} px-4 py-2 ${backgroundColor} border ${borderColor} rounded-full text-base font-medium text-[var(--primary-color)]`}>
        {content}
      </div>
    );
  },

  // For regular text content
  text: (content: string, options?: { bold?: boolean; color?: string; size?: string }) => {
    const { bold = false, color = "text-[var(--text-primary)]", size = "text-base" } = options || {};
    return (
      <span className={`${size} ${color} leading-tight ${bold ? 'font-medium' : 'font-normal'}`}>
        {content}
      </span>
    );
  },

  // For emphasized text (like grades)
  emphasized: (content: string, options?: { color?: string; size?: string }) => {
    const { color = "text-[var(--text-primary)]", size = "text-base" } = options || {};
    return (
      <span className={`${size} ${color} leading-tight font-medium`}>
        {content}
      </span>
    );
  },

  // For plain content without any styling
  plain: (content: string | React.ReactNode) => content,

  // For custom content with user-defined styling
  custom: (content: React.ReactNode) => content
};
