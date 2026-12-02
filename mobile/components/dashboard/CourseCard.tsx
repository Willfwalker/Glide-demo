import { View, Text, TouchableOpacity } from "react-native";
import { Course } from "../../config/api";

// 7 course colors (matching web app)
const COURSE_COLORS = [
  "#E0EFFF", // course-blue
  "#E9E3F5", // course-purple
  "#D1E7DD", // course-sage
  "#FFF8E7", // course-cream
  "#FCE7F3", // course-pink
  "#C7D2FE", // course-indigo
  "#FFE8D6", // course-peach
];

function isLightColor(color: string): boolean {
  let hexColor = color;
  if (hexColor.startsWith("#")) {
    hexColor = hexColor.slice(1);
  }
  if (hexColor.length === 3) {
    hexColor = hexColor[0] + hexColor[0] + hexColor[1] + hexColor[1] + hexColor[2] + hexColor[2];
  }
  if (hexColor.length !== 6) return false;

  const r = parseInt(hexColor.substring(0, 2), 16);
  const g = parseInt(hexColor.substring(2, 4), 16);
  const b = parseInt(hexColor.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

export function darkenColor(hex: string, percent: number = 50): string {
  hex = hex.replace("#", "");
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  if (hex.length !== 6) return "#000000";

  let r = parseInt(hex.substring(0, 2), 16) / 255;
  let g = parseInt(hex.substring(2, 4), 16) / 255;
  let b = parseInt(hex.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0,
    s = 0,
    l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  s = Math.min(1, s * 1.5);
  l = Math.max(0, (l * (100 - percent)) / 100);

  let r1: number, g1: number, b1: number;
  if (s === 0) {
    r1 = g1 = b1 = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r1 = hue2rgb(p, q, h + 1 / 3);
    g1 = hue2rgb(p, q, h);
    b1 = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function getTextColor(bgColor: string): string {
  if (isLightColor(bgColor)) {
    return darkenColor(bgColor, 60);
  }
  return "#ffffff";
}

export function getCourseColor(courseId: string, customColor?: string): string {
  // Only use custom color if it's a light/pastel color (luminance > 0.7)
  // Otherwise fall back to default pastel colors
  if (customColor && customColor.startsWith("#")) {
    const hex = customColor.replace("#", "");
    if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Only use if it's a light pastel color
      if (luminance > 0.7) {
        return customColor;
      }
    }
  }
  const numericId = parseInt(courseId, 10) || 0;
  return COURSE_COLORS[numericId % COURSE_COLORS.length];
}

function formatGrade(score: number | null | undefined): string {
  if (score === null || score === undefined) return "";
  return `${Math.round(score)}%`;
}

interface CourseCardProps {
  course: Course;
  onPress?: () => void;
}

export function CourseCard({ course, onPress }: CourseCardProps) {
  const bgColor = getCourseColor(course.id, course.color);
  const textColor = getTextColor(bgColor);
  const teacherName = course.teacherName || course.teachers?.[0]?.display_name;
  const hasGrade = course.grade?.has_grade && course.grade?.score !== null;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="w-full mb-2"
    >
      <View
        className="rounded-xl px-4 py-3 flex-row items-center"
        style={{ backgroundColor: bgColor }}
      >
        {/* Color accent bar */}
        <View
          className="w-1 h-12 rounded-full mr-3"
          style={{ backgroundColor: textColor }}
        />
        {/* Course info */}
        <View className="flex-1">
          <Text
            className="font-semibold text-base"
            numberOfLines={1}
            style={{ color: textColor }}
          >
            {course.displayName || course.name}
          </Text>
          <Text
            className="text-sm"
            numberOfLines={1}
            style={{ color: textColor, opacity: 0.7 }}
          >
            {course.courseCode || course.course_code}
            {teacherName ? ` • ${teacherName}` : ""}
          </Text>
        </View>
        {/* Grade badge */}
        {hasGrade && (
          <View
            className="rounded-lg px-3 py-1 ml-2"
            style={{ backgroundColor: textColor }}
          >
            <Text className="font-bold text-sm" style={{ color: bgColor }}>
              {formatGrade(course.grade?.score)}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

export function CourseCardSkeleton() {
  return (
    <View className="w-full mb-2">
      <View className="rounded-xl px-4 py-3 flex-row items-center bg-primary-100 dark:bg-primary-700">
        <View className="w-1 h-12 rounded-full mr-3 bg-primary-300 dark:bg-primary-500" />
        <View className="flex-1">
          <View className="h-4 w-3/4 bg-primary-200 dark:bg-primary-600 rounded mb-2" />
          <View className="h-3 w-1/2 bg-primary-200 dark:bg-primary-600 rounded" />
        </View>
        <View className="h-6 w-12 bg-primary-200 dark:bg-primary-600 rounded-lg ml-2" />
      </View>
    </View>
  );
}
