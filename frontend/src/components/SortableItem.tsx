'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SortableItemProps {
  id: string;
  label: string;
  isActive?: boolean;
}

export function SortableItem({ id, label, isActive }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 p-3 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm cursor-grab active:cursor-grabbing transition-all duration-200 hover:shadow-md",
        isDragging && "opacity-50 shadow-lg z-50",
        isActive && "ring-2 ring-[var(--glide-blue)] ring-opacity-50"
      )}
      {...attributes}
      {...listeners}
    >
      <GripVertical className={cn(
        "w-4 h-4 transition-colors",
        isDragging ? "text-[var(--glide-blue)]" : "text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
      )} />
      <span className="font-medium text-[var(--primary-color)] flex-1">{label}</span>
    </div>
  );
}
