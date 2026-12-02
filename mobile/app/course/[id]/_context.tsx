import React, { createContext, useContext, useState } from "react";

interface CourseContextType {
  courseId: string;
  courseName: string;
  courseColor: string;
  setCourseColor?: (color: string) => void;
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export function CourseProvider({
  children,
  courseId,
  courseName,
  courseColor: initialCourseColor,
}: {
  children: React.ReactNode;
  courseId: string;
  courseName: string;
  courseColor: string;
}) {
  const [courseColor, setCourseColor] = useState(initialCourseColor);

  return (
    <CourseContext.Provider value={{ courseId, courseName, courseColor, setCourseColor }}>
      {children}
    </CourseContext.Provider>
  );
}

export function useCourseContext() {
  const context = useContext(CourseContext);
  if (!context) {
    throw new Error("useCourseContext must be used within a CourseProvider");
  }
  return context;
}
