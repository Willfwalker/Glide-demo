'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { COURSE_COLOR_LIGHT_HEX, getCourseColorName } from '@/lib/courseColors';

// Define the course interface
interface Course {
  id: number;
  name: string;
  course_code: string;
  displayName?: string;
  customColor?: string;
  defaultColorIndex?: number;
}

interface CourseSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: Course;
  onSaveSettings: (courseId: number, displayName: string, selectedColor: string) => void;
  predefinedColors: string[];
}

export function CourseSettingsModal({
  open,
  onOpenChange,
  course,
  onSaveSettings,
  predefinedColors
}: CourseSettingsModalProps) {
  // State for the form inputs
  const [displayName, setDisplayName] = useState('');
  const [selectedColor, setSelectedColor] = useState('');

  // Initialize form values when the modal opens
  useEffect(() => {
    if (open) {
      setDisplayName(course.displayName || course.name);

      // Initialize color: use saved custom color or default based on course position
      if (course.customColor) {
        setSelectedColor(course.customColor);
      } else {
        // Use the default color based on course index
        const defaultColorIndex = course.defaultColorIndex || 0;
        const defaultColorClass = predefinedColors[defaultColorIndex % predefinedColors.length];
        const defaultHexColor = getHexColorValue(defaultColorClass);
        setSelectedColor(defaultHexColor);
      }
    }
  }, [open, course, predefinedColors]);

  // Handle saving the settings
  const handleSave = () => {
    onSaveSettings(course.id, displayName, selectedColor);
    onOpenChange(false);
  };

  // Convert CSS variable to hex value for color picker
  const getHexColorValue = (colorClass: string): string => {
    const colorName = getCourseColorName(colorClass);
    return colorName ? COURSE_COLOR_LIGHT_HEX[colorName] : COURSE_COLOR_LIGHT_HEX['course-blue'];
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-[var(--lighter-grey)]">
        <DialogHeader>
          <DialogTitle className="text-[var(--text-primary)]">Course Settings</DialogTitle>
          <DialogDescription className="text-[var(--text-secondary)]">
            Customize how this course appears on your dashboard.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <label htmlFor="displayName" className="text-right text-sm font-medium text-[var(--text-primary)]">
              Display Name
            </label>
            <input
              id="displayName"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="col-span-3 flex h-10 w-full rounded-md border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[var(--text-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glide-blue)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 text-[var(--text-primary)]"
              placeholder={course.name}
            />
          </div>

          {/* Course Color */}
          <div className="grid grid-cols-4 items-start gap-4 mt-4">
            <div className="text-right text-sm font-medium pt-2 text-[var(--text-primary)]">
              Course Color
            </div>
            <div className="col-span-3">
                <div className="grid grid-cols-6 gap-3">
                  {predefinedColors.map((colorClass, index) => {
                    const hexValue = getHexColorValue(colorClass);
                    const colorName = getCourseColorName(colorClass);
                    const isSelected = selectedColor === hexValue;

                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setSelectedColor(hexValue)}
                        data-color={colorName || undefined}
                        className={cn(
                          "course-color-swatch relative w-10 h-10 rounded-full border transition-all cursor-pointer",
                          isSelected ? "ring-2 ring-blue-500 ring-offset-2" : "border-[var(--border)] hover:ring-1 hover:ring-blue-200"
                        )}
                        style={{ backgroundColor: hexValue }}
                        aria-label={`Select color`}
                      >
                        {isSelected && (
                          <Check className="absolute inset-0 m-auto w-4 h-4 text-[var(--text-primary)] dark:text-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glide-blue)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-[var(--border)] hover:bg-[var(--nav-hover)] text-[var(--text-primary)] h-10 px-4 py-2 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glide-blue)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-[var(--glide-blue)] text-white h-10 px-4 py-2 cursor-pointer"
          >
            Save Changes
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
