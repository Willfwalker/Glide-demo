'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Calendar, Clock, Palette, FileText, Loader2 } from 'lucide-react';
import { createLocalDateTimeString } from '@/utils/dateUtils';

interface CalendarEvent {
  id?: string;
  title: string;
  start: string;
  end?: string;
  allDay?: boolean;
  backgroundColor?: string;
  extendedProps?: {
    description?: string;
    created_at?: Date | { toDate(): Date } | string;
    updated_at?: Date | { toDate(): Date } | string;
  };
}

interface EventData {
  title: string;
  start: string;
  end?: string;
  allDay?: boolean;
  description?: string;
  color?: string;
}

interface EventModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (eventData: EventData) => Promise<void>;
  initialData?: CalendarEvent;
  selectedDate?: string;
  selectedStartTime?: string;
  selectedEndTime?: string;
  mode: 'create' | 'edit';
}

const colorOptions = [
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#10b981' },
  { name: 'Yellow', value: '#f59e0b' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Purple', value: '#8b5cf6' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Cyan', value: '#06b6d4' },
];

export default function EventModal({
  open,
  onOpenChange,
  onSave,
  initialData,
  selectedDate,
  selectedStartTime,
  selectedEndTime,
  mode
}: EventModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [allDay, setAllDay] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Initialize form with data
  useEffect(() => {
    if (open) {
      if (mode === 'edit' && initialData) {
        setTitle(initialData.title || '');
        setDescription(initialData.extendedProps?.description || '');
        setColor(initialData.backgroundColor || '#3b82f6');

        if (initialData.start) {
          const startDateTime = new Date(initialData.start);
          setStartDate(startDateTime.toISOString().split('T')[0]);
          if (!initialData.allDay) {
            setStartTime(startDateTime.toTimeString().slice(0, 5));
          }
        }

        if (initialData.end) {
          const endDateTime = new Date(initialData.end);
          setEndDate(endDateTime.toISOString().split('T')[0]);
          if (!initialData.allDay) {
            setEndTime(endDateTime.toTimeString().slice(0, 5));
          }
        }

        setAllDay(initialData.allDay || false);
      } else if (mode === 'create') {
        // Reset form for new event
        setTitle('');
        setDescription('');
        setColor('#3b82f6');
        setAllDay(false);

        if (selectedStartTime && selectedEndTime) {
          // Handle drag selection with specific start and end times
          const startDateTime = new Date(selectedStartTime);
          const endDateTime = new Date(selectedEndTime);

          setStartDate(startDateTime.toISOString().split('T')[0]);
          setEndDate(endDateTime.toISOString().split('T')[0]);
          setStartTime(startDateTime.toTimeString().slice(0, 5));
          setEndTime(endDateTime.toTimeString().slice(0, 5));
        } else if (selectedDate) {
          setStartDate(selectedDate);
          setEndDate(selectedDate);
          setStartTime('09:00');
          setEndTime('10:00');
        } else {
          const today = new Date().toISOString().split('T')[0];
          setStartDate(today);
          setEndDate(today);
          setStartTime('09:00');
          setEndTime('10:00');
        }
      }
      setError('');
    }
  }, [open, mode, initialData, selectedDate, selectedStartTime, selectedEndTime]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validation
      if (!title.trim()) {
        throw new Error('Event title is required');
      }

      if (!startDate) {
        throw new Error('Start date is required');
      }

      // Create event data
      const eventData: Partial<EventData> = {
        title: title.trim(),
        description: description.trim(),
        color
      };

      // Handle dates and times
      if (allDay) {
        eventData.start = startDate;
        if (endDate && endDate !== startDate) {
          eventData.end = endDate;
        }
        eventData.allDay = true;
      } else {
        // Create timezone-aware datetime strings
        // This ensures the time is interpreted in the user's local timezone
        eventData.start = createLocalDateTimeString(startDate, startTime || '00:00');

        if (endDate && endTime) {
          eventData.end = createLocalDateTimeString(endDate, endTime);

          // Validate end time is after start time
          const startDateTime = new Date(eventData.start);
          const endDateTime = new Date(eventData.end);
          if (endDateTime <= startDateTime) {
            throw new Error('End time must be after start time');
          }
        }
      }

      await onSave(eventData as EventData);
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving event:', error);
      setError(error instanceof Error ? error.message : 'Failed to save event');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto z-[10000]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[var(--primary-color)]">
            {mode === 'create' ? 'Create New Event' : 'Edit Event'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              <FileText className="inline w-4 h-4 mr-1" />
              Event Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
              placeholder="Enter event title..."
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
              placeholder="Enter event description..."
            />
          </div>

          {/* All Day Toggle */}
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="allDay"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="rounded border-[var(--border)] text-[var(--glide-blue)] focus:ring-[var(--glide-blue)] cursor-pointer"
            />
            <label htmlFor="allDay" className="text-sm font-medium text-[var(--text-secondary)] cursor-pointer">
              All day event
            </label>
          </div>

          {/* Start Date/Time */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                Start Date *
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
                required
              />
            </div>
            {!allDay && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                  <Clock className="inline w-4 h-4 mr-1" />
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
                />
              </div>
            )}
          </div>

          {/* End Date/Time */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
              />
            </div>
            {!allDay && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent bg-[var(--card)] text-[var(--text-primary)]"
                />
              </div>
            )}
          </div>

          {/* Color Selection */}
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              <Palette className="inline w-4 h-4 mr-1" />
              Event Color
            </label>
            <div className="grid grid-cols-4 gap-2">
              {colorOptions.map((colorOption) => (
                <button
                  key={colorOption.value}
                  type="button"
                  onClick={() => setColor(colorOption.value)}
                  className={`w-full h-10 rounded-md border-2 transition-all cursor-pointer ${
                    color === colorOption.value
                      ? 'border-[var(--text-primary)] scale-105'
                      : 'border-[var(--border)] hover:border-[var(--text-tertiary)]'
                  }`}
                  style={{ backgroundColor: colorOption.value }}
                  title={colorOption.name}
                />
              ))}
            </div>
          </div>

          <DialogFooter className="flex gap-2 pt-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] bg-[var(--nav-hover)] rounded-md hover:bg-[var(--lighter-grey)] transition-colors cursor-pointer"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[var(--glide-blue)] rounded-md hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
              disabled={loading}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'create' ? 'Create Event' : 'Save Changes'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
