'use client';

/**
 * CourseCustomizationStep Component - New step in setup wizard
 * Allows users to customize course colors and names with animations
 */

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Palette, Edit3, Sparkles, Check } from 'lucide-react';
import { getCurrentCoursesData, updateFavoriteCourseColor, updateFavoriteCourseDisplayName, addFavoriteCourse } from '../../../services/api';
import { getCurrentSemesterCourses } from '../../../utils/courseFilters';

export function CourseCustomizationStep({ canvasUrl, canvasApiKey, onNext, onBack }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [customizations, setCustomizations] = useState({});
  const [animatingCourse, setAnimatingCourse] = useState(null);
  const [savingChanges, setSavingChanges] = useState(false);

  // Available color palette
  const colorPalette = [
    '#E0EFFF', '#EDE9FE', '#DCFCE7', '#FEF3C7', '#FCE7F3',
    '#C7D2FE', '#CCFBF1', '#FFEDD5', '#FFE4E6', '#F1F5F9',
    '#F7FEE7', '#FAF5FF', '#FEE2E2', '#E0F2FE', '#F0FDF4',
    '#FFFBEB', '#FDF2F8', '#EFF6FF', '#ECFDF5', '#FEF7FF'
  ];

  // Load courses when component mounts
  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await getCurrentCoursesData(true); // Force refresh for setup
      
      if (response && response.courses) {
        
        // Filter to current semester courses using the same utility as dashboard
        const currentSemesterCourses = getCurrentSemesterCourses(response.courses);

        setCourses(currentSemesterCourses);
        
        // Initialize customizations with current data
        const initialCustomizations = {};
        currentSemesterCourses.forEach((course, index) => {
          initialCustomizations[course.id] = {
            color: course.favoriteColor || colorPalette[index % colorPalette.length],
            customName: course.displayName || course.name,
            originalName: course.name
          };
        });
        setCustomizations(initialCustomizations);
      } else {
        console.warn('⚠️ [CourseCustomization] No courses data in response:', response);
        setError('No courses data received. Please try again.');
      }
    } catch (err) {
      console.error('❌ [CourseCustomization] Error loading courses:', err);
      setError(`Failed to load courses: ${err.message}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  // Handle color selection with animation
  const handleColorSelect = (courseId, color) => {
    setAnimatingCourse(courseId);
    setCustomizations(prev => ({
      ...prev,
      [courseId]: {
        ...prev[courseId],
        color: color
      }
    }));

    // Clear animation after a short delay
    setTimeout(() => {
      setAnimatingCourse(null);
    }, 150);
  };

  // Handle name change
  const handleNameChange = (courseId, newName) => {
    setCustomizations(prev => ({
      ...prev,
      [courseId]: {
        ...prev[courseId],
        customName: newName
      }
    }));
  };

  // Save all customizations and continue
  const handleSaveAndContinue = async () => {
    try {
      setSavingChanges(true);
      setError('');

      // Save each course's customizations
      for (const courseId of Object.keys(customizations)) {
        const customization = customizations[courseId];
        
        // Add course to favorites first
        await addFavoriteCourse(courseId);
        
        // Update color
        await updateFavoriteCourseColor(courseId, customization.color);
        
        // Update display name if changed
        if (customization.customName !== customization.originalName) {
          await updateFavoriteCourseDisplayName(courseId, customization.customName);
        }
      }

      // Move to next step
      onNext();
    } catch (err) {
      setError('Failed to save customizations. Please try again.');
      console.error('Error saving customizations:', err);
    } finally {
      setSavingChanges(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[var(--card)] rounded-2xl shadow-lg p-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--glide-blue-20)] rounded-full mb-4">
            <Sparkles className="w-8 h-8 text-[var(--glide-blue)] animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold text-[var(--primary-color)] mb-2">
            Loading Your Courses
          </h2>
          <p className="text-[var(--secondary-color)] mb-8">
            Fetching your current semester courses...
          </p>
          <div className="flex justify-center space-x-1">
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[var(--glide-blue)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in slide-in-from-right-10 duration-500">
      {/* Apple-style header */}
      <div className="text-center mb-12">
        <h2 className="text-3xl font-light text-[var(--text-primary)] mb-3 tracking-tight">
          Customize Your Courses
        </h2>
        <p className="text-lg text-[var(--text-secondary)] font-light leading-relaxed max-w-2xl mx-auto">
          Choose colors and names that make your dashboard uniquely yours
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mx-8 mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Courses List */}
      <div className="p-8">
        {courses.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-[var(--secondary-color)]">No current semester courses found.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {courses.map((course, index) => (
              <div 
                key={course.id}
                className={`border border-[var(--border)] rounded-xl p-6 transition-all duration-200 ${
                  animatingCourse === course.id ? 'shadow-md' : 'hover:shadow-sm'
                }`}
                style={{ 
                  backgroundColor: customizations[course.id]?.color + '15'
                }}
              >
                <div className="flex items-start space-x-6">
                  {/* Course Info */}
                  <div className="flex-1">
                    <div className="mb-4">
                      <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-1">
                        {course.name}
                      </h3>
                      <p className="text-sm text-[var(--secondary-color)]">
                        Course Code: {course.course_code}
                      </p>
                    </div>

                    {/* Custom Name Input */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                        <Edit3 className="w-4 h-4 inline mr-2" />
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={customizations[course.id]?.customName || ''}
                        onChange={(e) => handleNameChange(course.id, e.target.value)}
                        className="w-full px-4 py-2 border border-[var(--border)] rounded-lg focus:border-[var(--glide-blue)] focus:outline-none focus:ring-1 focus:ring-[var(--glide-blue)]"
                        placeholder="Enter custom name (optional)"
                      />
                    </div>

                    {/* Color Palette */}
                    <div>
                      <label className="block text-sm font-medium text-[var(--primary-color)] mb-3">
                        <Palette className="w-4 h-4 inline mr-2" />
                        Choose Color
                      </label>
                      <div className="grid grid-cols-10 gap-2">
                        {colorPalette.map((color) => (
                          <button
                            key={color}
                            onClick={() => handleColorSelect(course.id, color)}
                            className={`w-8 h-8 rounded-lg border-2 transition-all duration-150 hover:scale-105 ${
                              customizations[course.id]?.color === color
                                ? 'border-gray-800 shadow-sm'
                                : 'border-[var(--border)] hover:border-gray-500'
                            }`}
                            style={{ backgroundColor: color }}
                            aria-label={`Select color ${color}`}
                          >
                            {customizations[course.id]?.color === color && (
                              <Check className="w-4 h-4 text-[var(--text-primary)] mx-auto" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Preview */}
                  <div className="flex-shrink-0">
                    <div className="text-center">
                      <p className="text-sm text-[var(--secondary-color)] mb-2">Preview</p>
                      <div 
                        className="w-24 h-16 rounded-lg shadow-md flex items-center justify-center transition-all duration-300"
                        style={{ backgroundColor: customizations[course.id]?.color }}
                      >
                        <div className="text-center">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate max-w-20">
                            {customizations[course.id]?.customName || course.name}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Ready Section */}
        <div className="mt-8 p-6 bg-blue-50 rounded-xl border border-blue-200">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <Sparkles className="w-5 h-5 text-[var(--glide-blue)]" />
            <h4 className="text-lg font-semibold text-[var(--primary-color)]">Ready to organize your learning!</h4>
            <Sparkles className="w-5 h-5 text-[var(--glide-blue)]" />
          </div>
          <p className="text-center text-[var(--secondary-color)] text-sm">
            Your personalized course dashboard awaits. Each course will display with your chosen colors and names.
          </p>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="px-8 py-8 bg-[var(--muted)] border-t border-[var(--border)]">
        <div className="flex justify-between items-center max-w-4xl mx-auto">
          <button
            onClick={onBack}
            className="flex items-center px-6 py-3 text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors cursor-pointer hover:bg-[var(--card)] rounded-lg"
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back to API Key
          </button>
          
          <button
            onClick={handleSaveAndContinue}
            disabled={savingChanges}
            className="flex items-center bg-[var(--glide-blue)] hover:bg-[var(--blue-accent-hover)] text-white font-medium py-3 px-6 rounded-lg transition-all shadow-md hover:shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {savingChanges ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Saving Your Style...
              </>
            ) : (
              <>
                Complete Setup
                <ChevronRight className="w-4 h-4 ml-2" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}