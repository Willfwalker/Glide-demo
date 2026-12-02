'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, Loader2 } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
  end_at?: string;
}

interface ClassSchedule {
  courseId: number;
  courseName: string;
  courseCode: string;
  days: string[];
  startTime: string;
  endTime: string;
}

interface AddClassScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (schedules: ClassSchedule[]) => Promise<void>;
  userId: string;
}

const DAYS_OF_WEEK = [
  { label: 'M', value: 'Monday', fullName: 'Monday' },
  { label: 'T', value: 'Tuesday', fullName: 'Tuesday' },
  { label: 'W', value: 'Wednesday', fullName: 'Wednesday' },
  { label: 'Th', value: 'Thursday', fullName: 'Thursday' },
  { label: 'F', value: 'Friday', fullName: 'Friday' }
];

export function AddClassScheduleModal({ isOpen, onClose, onSave, userId }: AddClassScheduleModalProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selectedCourses, setSelectedCourses] = useState<Set<number>>(new Set());
  const [schedules, setSchedules] = useState<Map<number, Omit<ClassSchedule, 'courseId' | 'courseName' | 'courseCode'>>>(new Map());

  useEffect(() => {
    if (isOpen && userId) {
      loadCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, userId]);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch current semester courses from Firebase
      const coursesRef = collection(db, 'users', userId, 'courses');
      const snapshot = await getDocs(coursesRef);

      const now = new Date();
      const currentCourses: Course[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();

        // Only include courses with status 'current'
        if (data.status !== 'current') {
          return;
        }

        // Additional check: if end_at exists, make sure it's in the future
        if (data.end_at) {
          const endDate = new Date(data.end_at);
          if (endDate < now) {
            return; // Skip courses that have already ended
          }
        }

        currentCourses.push({
          id: data.id,
          name: data.name,
          course_code: data.course_code,
          term: data.term,
          end_at: data.end_at
        });
      });

      // Sort courses by name
      currentCourses.sort((a, b) => a.name.localeCompare(b.name));
      setCourses(currentCourses);

    } catch (err) {
      console.error('Error loading courses:', err);
      setError('Failed to load courses. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleCourse = (courseId: number) => {
    const newSelected = new Set(selectedCourses);
    if (newSelected.has(courseId)) {
      newSelected.delete(courseId);
      // Remove schedule data for this course
      const newSchedules = new Map(schedules);
      newSchedules.delete(courseId);
      setSchedules(newSchedules);
    } else {
      newSelected.add(courseId);
      // Initialize schedule data with defaults
      const newSchedules = new Map(schedules);
      newSchedules.set(courseId, {
        days: [],
        startTime: '09:00',
        endTime: '10:15'
      });
      setSchedules(newSchedules);
    }
    setSelectedCourses(newSelected);
  };

  const toggleDay = (courseId: number, day: string) => {
    const schedule = schedules.get(courseId);
    if (!schedule) return;

    const newDays = schedule.days.includes(day)
      ? schedule.days.filter(d => d !== day)
      : [...schedule.days, day];

    const newSchedules = new Map(schedules);
    newSchedules.set(courseId, { ...schedule, days: newDays });
    setSchedules(newSchedules);
  };

  const updateTime = (courseId: number, field: 'startTime' | 'endTime', value: string) => {
    const schedule = schedules.get(courseId);
    if (!schedule) return;

    const newSchedules = new Map(schedules);
    newSchedules.set(courseId, { ...schedule, [field]: value });
    setSchedules(newSchedules);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');

      // Validate that all selected courses have days and times
      const classSchedules: ClassSchedule[] = [];
      for (const courseId of selectedCourses) {
        const schedule = schedules.get(courseId);
        const course = courses.find(c => c.id === courseId);
        
        if (!schedule || !course) continue;
        
        if (schedule.days.length === 0) {
          setError(`Please select at least one day for ${course.name}`);
          setSaving(false);
          return;
        }

        classSchedules.push({
          courseId,
          courseName: course.name,
          courseCode: course.course_code,
          days: schedule.days,
          startTime: schedule.startTime,
          endTime: schedule.endTime
        });
      }

      if (classSchedules.length === 0) {
        setError('Please select at least one course');
        setSaving(false);
        return;
      }

      await onSave(classSchedules);
      
      // Reset state
      setSelectedCourses(new Set());
      setSchedules(new Map());
      onClose();
    } catch (err) {
      console.error('Error saving class schedules:', err);
      setError('Failed to save class schedules. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-in fade-in-0">
      <div className="bg-[var(--card)] rounded-lg shadow-lg max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-[var(--nav-border)] animate-in fade-in-0 zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[var(--nav-border)]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[var(--primary-color)]">Add Class Schedule</h2>
              <p className="text-sm text-[var(--secondary-color)] mt-0.5">
                Select courses and set their meeting times
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors disabled:opacity-50 rounded-sm opacity-70 hover:opacity-100"
            disabled={saving}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          ) : courses.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-[var(--secondary-color)]">No current courses found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {courses.map((course) => {
                const isSelected = selectedCourses.has(course.id);
                const schedule = schedules.get(course.id);

                return (
                  <div
                    key={course.id}
                    className={`border rounded-xl p-4 transition-all ${
                      isSelected
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--border)]'
                    }`}
                  >
                    {/* Course Header */}
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCourse(course.id)}
                        className="mt-1 w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <h3 className="font-semibold text-[var(--primary-color)]">
                          {course.name}
                        </h3>
                        <p className="text-sm text-[var(--secondary-color)] mt-0.5">
                          {course.course_code}
                        </p>

                        {/* Schedule Inputs - Only show when selected */}
                        {isSelected && schedule && (
                          <div className="mt-4 space-y-3">
                            {/* Days Selection */}
                            <div>
                              <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                                Days
                              </label>
                              <div className="flex gap-2">
                                {DAYS_OF_WEEK.map((day) => (
                                  <button
                                    key={day.value}
                                    type="button"
                                    onClick={() => toggleDay(course.id, day.value)}
                                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                      schedule.days.includes(day.value)
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-[var(--muted)] text-[var(--text-primary)] hover:bg-[var(--muted)]'
                                    }`}
                                  >
                                    {day.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Time Inputs */}
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                                  Start Time
                                </label>
                                <input
                                  type="time"
                                  value={schedule.startTime}
                                  onChange={(e) => updateTime(course.id, 'startTime', e.target.value)}
                                  className="w-full px-3 py-2 border border-[var(--nav-border)] bg-[var(--white-grey)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-[var(--primary-color)]"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-[var(--primary-color)] mb-1.5">
                                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                                  End Time
                                </label>
                                <input
                                  type="time"
                                  value={schedule.endTime}
                                  onChange={(e) => updateTime(course.id, 'endTime', e.target.value)}
                                  className="w-full px-3 py-2 border border-[var(--nav-border)] bg-[var(--white-grey)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-[var(--primary-color)]"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-[var(--nav-border)] bg-[var(--white-grey)]">
          <p className="text-sm text-[var(--secondary-color)]">
            {selectedCourses.size} course{selectedCourses.size !== 1 ? 's' : ''} selected
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-[var(--secondary-color)] bg-[var(--card)] border border-[var(--nav-border)] rounded-lg hover:bg-[var(--muted)] transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || selectedCourses.size === 0}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Adding to Calendar...
                </>
              ) : (
                'Add to Calendar'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

