'use client';

import React from 'react';

// Base skeleton component
export function Skeleton({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`animate-pulse bg-[var(--muted)] rounded ${className}`}
      {...props}
    />
  );
}

// Enhanced skeleton with shimmer effect
export function ShimmerSkeleton({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`shimmer rounded ${className}`}
      {...props}
    />
  );
}

// Current Courses skeleton that matches the actual layout
export function CurrentCoursesSkeleton() {
  return (
    <div className="bg-[var(--white-grey)] p-6 rounded-lg shadow-sm border border-[var(--border)]">
      {/* Header skeleton */}
      <div className="flex justify-between items-center mb-6">
        <ShimmerSkeleton className="h-8 w-48" />
        <ShimmerSkeleton className="h-8 w-24" />
      </div>

      {/* Course cards grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-[var(--muted)] rounded-lg p-6 min-h-[10rem] relative">
            {/* Course code skeleton */}
            <ShimmerSkeleton className="h-4 w-16 mb-4" />
            
            {/* Course name skeleton */}
            <ShimmerSkeleton className="h-6 w-32 mb-6" />
            
            {/* Bottom section */}
            <div className="absolute bottom-6 left-6 right-6">
              <div className="flex justify-between items-end">
                <div>
                  <ShimmerSkeleton className="h-4 w-24 mb-2" />
                  <ShimmerSkeleton className="h-6 w-12" />
                </div>
                <ShimmerSkeleton className="h-8 w-8 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Announcements skeleton
export function AnnouncementsSkeleton() {
  return (
    <div className="bg-[var(--white-grey)] p-6 rounded-lg shadow-sm border border-[var(--border)]">
      {/* Header skeleton */}
      <div className="flex justify-between items-center mb-6">
        <ShimmerSkeleton className="h-8 w-40" />
        <ShimmerSkeleton className="h-8 w-20" />
      </div>

      {/* Announcements list skeleton */}
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="border-b border-[var(--border)] pb-4 last:border-b-0">
            <div className="flex justify-between items-start mb-2">
              <ShimmerSkeleton className="h-5 w-48" />
              <ShimmerSkeleton className="h-4 w-20" />
            </div>
            <ShimmerSkeleton className="h-4 w-32 mb-2" />
            <ShimmerSkeleton className="h-4 w-full mb-1" />
            <ShimmerSkeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Upcoming Assignments skeleton
export function UpcomingAssignmentsSkeleton() {
  return (
    <div className="bg-[var(--white-grey)] p-6 rounded-lg shadow-sm border border-[var(--border)]">
      {/* Header skeleton */}
      <div className="flex justify-between items-center mb-6">
        <ShimmerSkeleton className="h-8 w-44" />
        <ShimmerSkeleton className="h-8 w-20" />
      </div>

      {/* Assignments list skeleton */}
      <div className="space-y-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="border-b border-[var(--border)] pb-4 last:border-b-0">
            <div className="flex justify-between items-start mb-2">
              <div className="flex-1">
                <ShimmerSkeleton className="h-5 w-56 mb-2" />
                <ShimmerSkeleton className="h-4 w-32" />
              </div>
              <div className="text-right">
                <ShimmerSkeleton className="h-4 w-20 mb-1" />
                <ShimmerSkeleton className="h-4 w-16" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Course page skeleton
export function CoursePageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Course header skeleton */}
      <div className="rounded-lg p-6 bg-gray-300">
        <div className="flex justify-between items-start">
          <div>
            <ShimmerSkeleton className="h-9 w-80 mb-2 bg-gray-400" />
            <ShimmerSkeleton className="h-5 w-32 mb-1 bg-gray-400" />
            <ShimmerSkeleton className="h-4 w-48 bg-gray-400" />
          </div>
          <div className="flex flex-col items-end">
            <ShimmerSkeleton className="h-8 w-20 mb-4 bg-gray-400" />
            <div className="text-right">
              <ShimmerSkeleton className="h-6 w-16 mb-1 bg-gray-400" />
              <ShimmerSkeleton className="h-4 w-12 bg-gray-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Course content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assignments section skeleton */}
        <div className="bg-[var(--card)] rounded-lg shadow-sm p-6">
          <ShimmerSkeleton className="h-6 w-32 mb-4" />
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="border-b border-[var(--border)] pb-3 last:border-b-0">
                <ShimmerSkeleton className="h-5 w-48 mb-2" />
                <ShimmerSkeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        </div>

        {/* Announcements section skeleton */}
        <div className="bg-[var(--card)] rounded-lg shadow-sm p-6">
          <ShimmerSkeleton className="h-6 w-36 mb-4" />
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="border-b border-[var(--border)] pb-3 last:border-b-0">
                <ShimmerSkeleton className="h-5 w-40 mb-2" />
                <ShimmerSkeleton className="h-4 w-full mb-1" />
                <ShimmerSkeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Todo page skeleton
export function TodoPageSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-8 h-full">
      {/* Left Half - Todo List skeleton */}
      <div className="bg-[var(--card)] rounded-lg shadow-sm p-6">
        <ShimmerSkeleton className="h-6 w-32 mb-6" />
        
        <div className="space-y-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="flex items-center space-x-3 p-3 border border-[var(--border)] rounded-lg">
              <ShimmerSkeleton className="h-5 w-5 rounded" />
              <div className="flex-1">
                <ShimmerSkeleton className="h-4 w-48 mb-1" />
                <ShimmerSkeleton className="h-3 w-24" />
              </div>
              <ShimmerSkeleton className="h-8 w-8 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Right Half skeleton */}
      <div className="bg-[var(--card)] rounded-lg shadow-sm p-6 flex items-center justify-center">
        <div className="text-center">
          <ShimmerSkeleton className="h-6 w-32 mb-2 mx-auto" />
          <ShimmerSkeleton className="h-4 w-48 mx-auto" />
        </div>
      </div>
    </div>
  );
}

// Generic page skeleton
export function GenericPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <ShimmerSkeleton className="h-8 w-64" />
      
      {/* Content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <ShimmerSkeleton className="h-48 w-full rounded-lg" />
          <ShimmerSkeleton className="h-32 w-full rounded-lg" />
        </div>
        <div className="space-y-4">
          <ShimmerSkeleton className="h-24 w-full rounded-lg" />
          <ShimmerSkeleton className="h-24 w-full rounded-lg" />
          <ShimmerSkeleton className="h-24 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
