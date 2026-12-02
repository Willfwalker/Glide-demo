export const COURSE_COLOR_NAMES = [
  'course-blue',
  'course-purple',
  'course-sage',
  'course-cream',
  'course-pink',
  'course-indigo',
  'course-peach'
] as const;

export type CourseColorName = typeof COURSE_COLOR_NAMES[number];

export const normalizeHex = (value: string): string | null => {
  if (!value.startsWith('#')) return null;
  let hex = value.slice(1);
  if (hex.length === 3) {
    hex = hex.split('').map((channel) => channel + channel).join('');
  }
  if (hex.length !== 6) return null;
  return `#${hex.toLowerCase()}`;
};

export const COURSE_COLOR_LIGHT_HEX: Record<CourseColorName, string> = {
  'course-blue': '#E0EFFF',
  'course-purple': '#E9E3F5',
  'course-sage': '#D1E7DD',
  'course-cream': '#FFF8E7',
  'course-pink': '#FCE7F3',
  'course-indigo': '#C7D2FE',
  'course-peach': '#FFE8D6'
};

export const COURSE_COLOR_DARK_TEXT_HEX: Record<CourseColorName, string> = {
  'course-blue': '#93C5FD',
  'course-purple': '#C4B5FD',
  'course-sage': '#86EFAC',
  'course-cream': '#E5C778',
  'course-pink': '#F9A8D4',
  'course-indigo': '#A5B4FC',
  'course-peach': '#FDBA74'
};

export const COURSE_COLOR_BG_CLASSES = COURSE_COLOR_NAMES.map(
  (name) => `bg-[var(--${name})]`
);

const COURSE_COLOR_HEX_ENTRIES = COURSE_COLOR_NAMES.map((name) => {
  const normalized = normalizeHex(COURSE_COLOR_LIGHT_HEX[name]);
  return [normalized || COURSE_COLOR_LIGHT_HEX[name].toLowerCase(), name] as const;
});

export const COURSE_COLOR_HEX_TO_NAME = Object.fromEntries(
  COURSE_COLOR_HEX_ENTRIES
) as Record<string, CourseColorName>;

const extractCourseVarName = (value: string): string | null => {
  if (value.startsWith('bg-[var(--') && value.endsWith(')]')) {
    return value.slice('bg-[var(--'.length, -2);
  }
  if (value.startsWith('var(--') && value.endsWith(')')) {
    return value.slice('var(--'.length, -1);
  }
  return null;
};

export const isCourseColorName = (value: string): value is CourseColorName =>
  COURSE_COLOR_NAMES.includes(value as CourseColorName);

export const getCourseColorName = (value: string): CourseColorName | null => {
  if (!value) return null;
  const varName = extractCourseVarName(value);
  if (varName && isCourseColorName(varName)) {
    return varName;
  }
  const normalizedHex = normalizeHex(value);
  if (!normalizedHex) return null;
  return COURSE_COLOR_HEX_TO_NAME[normalizedHex] || null;
};

export const getCourseColorVar = (name: CourseColorName): string =>
  `var(--${name})`;

export const getCourseColorBorderVar = (name: CourseColorName): string =>
  `var(--${name}-border)`;

export const getCourseColorTextVar = (name: CourseColorName): string =>
  `var(--${name}-text)`;
