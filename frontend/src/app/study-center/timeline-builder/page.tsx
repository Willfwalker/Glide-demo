'use client';

import React, { useState } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '@/components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { CourseSelector } from '@/components/shared/CourseSelector';
import { saveTimelineToDatabase } from '@/services/api';
import {
  Plus,
  Clock,
  Save,
  Trash2,
  Calendar,
  GripVertical,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

interface TimelineEvent {
  id: string;
  title: string;
  date: string;
  description: string;
  location?: string;
  category?: string;
}

export default function TimelineBuilder() {
  const { } = useTypedAuth();
  const [timeline, setTimeline] = useState({
    title: '',
    description: '',
    events: [] as TimelineEvent[]
  });
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const addEvent = () => {
    const newEvent: TimelineEvent = {
      id: Date.now().toString(),
      title: '',
      date: '',
      description: '',
      location: '',
      category: ''
    };
    setTimeline(prev => ({
      ...prev,
      events: [...prev.events, newEvent]
    }));
  };

  const removeEvent = (eventId: string) => {
    setTimeline(prev => ({
      ...prev,
      events: prev.events.filter(event => event.id !== eventId)
    }));
  };

  const updateEvent = (eventId: string, field: keyof TimelineEvent, value: string) => {
    setTimeline(prev => ({
      ...prev,
      events: prev.events.map(event =>
        event.id === eventId ? { ...event, [field]: value } : event
      )
    }));
  };

  const moveEvent = (eventId: string, direction: 'up' | 'down') => {
    setTimeline(prev => {
      const events = [...prev.events];
      const currentIndex = events.findIndex(event => event.id === eventId);
      
      if (direction === 'up' && currentIndex > 0) {
        [events[currentIndex], events[currentIndex - 1]] = [events[currentIndex - 1], events[currentIndex]];
      } else if (direction === 'down' && currentIndex < events.length - 1) {
        [events[currentIndex], events[currentIndex + 1]] = [events[currentIndex + 1], events[currentIndex]];
      }
      
      return { ...prev, events };
    });
  };

  const sortEventsByDate = () => {
    setTimeline(prev => ({
      ...prev,
      events: [...prev.events].sort((a, b) => {
        if (!a.date || !b.date) return 0;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      })
    }));
  };

  const handleSave = async () => {
    if (!timeline.title.trim()) {
      alert('Please enter a timeline title');
      return;
    }

    if (!selectedCourse) {
      alert('Please select a course');
      return;
    }

    if (timeline.events.length === 0) {
      alert('Please add at least one event');
      return;
    }

    try {
      setLoading(true);

      const response = await saveTimelineToDatabase({
        timeline,
        courseId: selectedCourse
      });


      if ((response as any)?.success) {
        alert('Timeline saved successfully!');
        setShowSaveModal(false);
        // Reset form
        setTimeline({
          title: '',
          description: '',
          events: []
        });
        setSelectedCourse(null);
      } else {
        throw new Error('Failed to save timeline');
      }
    } catch (error) {
      console.error('Error saving timeline:', error);
      alert(`Failed to save timeline: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Timeline Builder" />
      <Breadcrumb />
      <div className="p-8">
        <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-2">Timeline Builder</h1>
            <p className="text-[var(--secondary-color)] text-lg">
              Create visual timelines for historical events, project milestones, and course content organization.
            </p>
          </div>

          {/* Timeline Form */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-6">
            <div className="space-y-6">
              {/* Timeline Title */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Timeline Title *
                </label>
                <input
                  type="text"
                  value={timeline.title}
                  onChange={(e) => setTimeline(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter timeline title (e.g., World War II Timeline, Project Milestones)"
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>

              {/* Timeline Description */}
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={timeline.description}
                  onChange={(e) => setTimeline(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief description of the timeline..."
                  rows={3}
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>

              {/* Events Section */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-[var(--primary-color)]">Timeline Events</h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={sortEventsByDate}
                      className="flex items-center px-3 py-2 text-sm bg-[var(--muted)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] transition-colors"
                    >
                      <Calendar className="w-4 h-4 mr-1" />
                      Sort by Date
                    </button>
                    <button
                      onClick={addEvent}
                      className="flex items-center px-3 py-2 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Event
                    </button>
                  </div>
                </div>

                {timeline.events.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-[var(--border)] rounded-lg">
                    <Clock className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-4" />
                    <p className="text-[var(--secondary-color)]">No events added yet</p>
                    <p className="text-sm text-[var(--text-secondary)] mt-2">
                      Click &quot;Add Event&quot; to start building your timeline
                    </p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Timeline Visualization */}
                    <div className="bg-[var(--card)] rounded-lg p-6 border border-[var(--border)]">
                      <h4 className="text-lg font-medium text-[var(--primary-color)] mb-6">Timeline Preview</h4>
                      <div className="relative">
                        {/* Timeline Line */}
                        <div className="absolute top-8 left-0 right-0 h-0.5 bg-gray-300"></div>

                        {/* Timeline Events */}
                        <div className="flex justify-between items-start min-h-32 overflow-x-auto pb-4">
                          {timeline.events
                            .sort((a, b) => new Date(a.date + 'T00:00:00').getTime() - new Date(b.date + 'T00:00:00').getTime())
                            .map((event, index) => (
                              <div key={event.id} className="flex flex-col items-center min-w-48 mx-2">
                                {/* Event Marker - positioned to align with timeline line */}
                                <div className="w-4 h-4 bg-[var(--glide-blue)] rounded-full border-2 border-white shadow-md z-10 mt-6"></div>

                                {/* Event Card */}
                                <div className="mt-4 bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 shadow-sm max-w-48">
                                  <div className="text-sm font-medium text-[var(--primary-color)] mb-1 line-clamp-2">
                                    {event.title || `Event ${index + 1}`}
                                  </div>
                                  <div className="text-xs text-[var(--text-secondary)] mb-2">
                                    {event.date ? new Date(event.date + 'T00:00:00').toLocaleDateString() : 'No date'}
                                  </div>
                                  {event.description && (
                                    <div className="text-xs text-[var(--text-secondary)] line-clamp-3">
                                      {event.description}
                                    </div>
                                  )}
                                  {event.location && (
                                    <div className="text-xs text-[var(--glide-blue)] mt-1">
                                      📍 {event.location}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>

                    {/* Event Editor */}
                    <div className="space-y-4">
                      <h4 className="text-lg font-medium text-[var(--primary-color)]">Edit Events</h4>
                      {timeline.events.map((event, index) => (
                        <div key={event.id} className="border border-[var(--border)] rounded-lg p-4 bg-[var(--muted)]">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center space-x-2">
                              <div className="flex flex-col space-y-1">
                                <button
                                  onClick={() => moveEvent(event.id, 'up')}
                                  disabled={index === 0}
                                className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ChevronRight className="w-4 h-4 rotate-[-90deg]" />
                              </button>
                              <button
                                onClick={() => moveEvent(event.id, 'down')}
                                disabled={index === timeline.events.length - 1}
                                className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ChevronDown className="w-4 h-4" />
                              </button>
                            </div>
                            <GripVertical className="w-4 h-4 text-[var(--text-secondary)]" />
                            <span className="text-sm font-medium text-[var(--text-secondary)]">Event {index + 1}</span>
                          </div>
                          <button
                            onClick={() => removeEvent(event.id)}
                            className="p-1 text-red-500 hover:text-red-700 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
                              Event Title *
                            </label>
                            <input
                              type="text"
                              value={event.title}
                              onChange={(e) => updateEvent(event.id, 'title', e.target.value)}
                              placeholder="Enter event title"
                              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
                              Date *
                            </label>
                            <input
                              type="date"
                              value={event.date}
                              onChange={(e) => updateEvent(event.id, 'date', e.target.value)}
                              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
                              Location (Optional)
                            </label>
                            <input
                              type="text"
                              value={event.location || ''}
                              onChange={(e) => updateEvent(event.id, 'location', e.target.value)}
                              placeholder="Enter location"
                              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
                              Category (Optional)
                            </label>
                            <input
                              type="text"
                              value={event.category || ''}
                              onChange={(e) => updateEvent(event.id, 'category', e.target.value)}
                              placeholder="Enter category"
                              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
                              Description
                            </label>
                            <textarea
                              value={event.description}
                              onChange={(e) => updateEvent(event.id, 'description', e.target.value)}
                              placeholder="Describe the event..."
                              rows={3}
                              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Save Button */}
              <div className="flex justify-center pt-6">
                <button
                  onClick={() => setShowSaveModal(true)}
                  disabled={!timeline.title.trim() || timeline.events.length === 0}
                  className="flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Save className="w-5 h-5 mr-2" />
                  Save Timeline
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Save Modal */}
      <Dialog open={showSaveModal} onOpenChange={setShowSaveModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save Timeline</DialogTitle>
            <DialogDescription>
              Choose a course to save your timeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <CourseSelector
              selectedCourse={selectedCourse}
              onCourseSelect={setSelectedCourse}
              placeholder="Choose a course..."
              required
              label="Select Course"
            />
            <div className="flex justify-end space-x-3 pt-4">
              <button
                onClick={() => setShowSaveModal(false)}
                disabled={loading}
                className="px-4 py-2 text-[var(--text-primary)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!selectedCourse || loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Timeline
                  </>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
