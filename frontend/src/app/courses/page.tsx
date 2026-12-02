'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { getCurrentCoursesData } from '../../services/api';
import { Header } from '../../components/Header';
import { Breadcrumb } from '../../components/Breadcrumb';
import { StyledDataTable, createStyledContent } from '../../components/shared/StyledDataTable';
import { SearchAndFilter } from '../../components/shared/SearchAndFilter';
import { getCurrentSemesterCourses, getLastSemesterCourses } from '../../utils/courseFilters';
import { isDevelopment } from '../../utils/environment';
import { ChevronRight } from 'lucide-react';

interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
  logout: () => Promise<void>;
}

interface Teacher {
  id: number;
  display_name: string;
  avatar_image_url?: string;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
  teachers?: Teacher[];
  grade?: number | null;
  grade_letter?: string | null;
  displayName?: string;
  customColor?: string;
}

// Define API response interfaces
interface CoursesResponse {
  status: string;
  source: string;
  courses: Course[];
  error?: string | null;
  timing: {
    totalTimeMs: string;
    
  }
}

const CoursesPage = () => {

  const { user } = useAuth() as AuthContextType;
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize semester from URL search params
  const semesterFromUrl = searchParams.get('semester') as 'current' | 'last' | null;
  const initialSemester = semesterFromUrl === 'last' ? 'last' : 'current';

  const [currentCoursesData, setCurrentCoursesData] = useState < {
    loading: boolean;
    error?: string | null;
    data: CoursesResponse | null;
    source?: string | null;
  }>({
    loading: true,
    error: null,
    data: null,
  });
  const [activeSemester, setActiveSemester] = useState<'current' | 'last'>(initialSemester);
  const [semesterLoading, setSemesterLoading] = useState<boolean>(false);
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [sortOption, setSortOption] = useState<string>('name-asc');
  const [gradeFilter, setGradeFilter] = useState<string>('all');

  // Sync activeSemester state with URL search params
  useEffect(() => {
    const semesterParam = searchParams.get('semester') as 'current' | 'last' | null;
    const urlSemester = semesterParam === 'last' ? 'last' : 'current';
    if (urlSemester !== activeSemester) {
      setActiveSemester(urlSemester);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Fetch detailed course data
  useEffect(() => {
    if (!user) {
      return;
    }

    const fetchDetailedCoursesData = async () => {
      try {
        setCurrentCoursesData((prev) => ({ ...prev, loading: true, error: null }));

        const data= await getCurrentCoursesData() as CoursesResponse;

        setCurrentCoursesData((prev) => ({
          ...prev,
          loading: false,
          data: data,
          error: data.error,
          source: data.source
        }));

      } catch (err: unknown) {
        console.error('Failed to fetch detailed course data:', err);
        setCurrentCoursesData((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to fetch detailed course data',
        }));
      }
    };

    fetchDetailedCoursesData();
  }, [user, router]);




  if (!user) {
    return null; // Will redirect in useEffect
  }



  // Helper function to sort courses
  const sortCourses = (courses: Course[]) => {
    return [...courses].sort((a, b) => {
      switch (sortOption) {
        case 'name-asc':
          return (a.displayName || a.name).localeCompare(b.displayName || b.name);
        case 'name-desc':
          return (b.displayName || b.name).localeCompare(a.displayName || a.name);
        case 'code-asc':
          return a.course_code.localeCompare(b.course_code);
        case 'code-desc':
          return b.course_code.localeCompare(a.course_code);
        case 'grade-desc':
          const gradeA = a.grade ?? -1;
          const gradeB = b.grade ?? -1;
          return gradeB - gradeA;
        case 'grade-asc':
          const gradeA2 = a.grade ?? -1;
          const gradeB2 = b.grade ?? -1;
          return gradeA2 - gradeB2;
        default:
          return 0;
      }
    });
  };

  // Helper function to filter courses by grade
  const filterCoursesByGrade = (courses: Course[]) => {
    if (gradeFilter === 'all') return courses;

    return courses.filter(course => {
      const grade = course.grade;
      switch (gradeFilter) {
        case 'graded':
          return grade !== null && grade !== undefined;
        case 'ungraded':
          return grade === null || grade === undefined;
        case 'high-grade':
          return grade !== null && grade !== undefined && grade >= 90;
        case 'medium-grade':
          return grade !== null && grade !== undefined && grade >= 70 && grade < 90;
        case 'low-grade':
          return grade !== null && grade !== undefined && grade < 70;
        default:
          return true;
      }
    });
  };

  // Filter courses based on active semester, search, sort, and grade filter
  const getFilteredCourses = () => {
    const courses = (currentCoursesData.data?.courses as Course[]) || [];

    if (courses.length === 0) return [];

    // Get courses from current or last semester using utility functions
    let semesterCourses: Course[] = [];
    if (activeSemester === 'current') {
      semesterCourses = getCurrentSemesterCourses(courses);
    } else {
      semesterCourses = getLastSemesterCourses(courses);
    }

    // Apply search filter
    if (courseSearch.trim()) {
      const searchTerm = courseSearch.toLowerCase().trim();
      semesterCourses = semesterCourses.filter(course =>
        (course.displayName || course.name).toLowerCase().includes(searchTerm) ||
        course.course_code.toLowerCase().includes(searchTerm) ||
        (course.teachers && course.teachers.some(teacher =>
          teacher.display_name.toLowerCase().includes(searchTerm)
        ))
      );
    }

    // Apply grade filter
    semesterCourses = filterCoursesByGrade(semesterCourses);

    // Apply sorting
    semesterCourses = sortCourses(semesterCourses);

    return semesterCourses;
  };

  // Handle semester switching with loading animation
  const handleSemesterSwitch = async (semester: 'current' | 'last') => {
    if (semester === activeSemester) return;

    setSemesterLoading(true);

    // Update URL search params to persist semester selection
    const params = new URLSearchParams(searchParams.toString());
    params.set('semester', semester);
    router.push(`/courses?${params.toString()}`, { scroll: false });

    // Simulate a brief loading period for better UX
    await new Promise(resolve => setTimeout(resolve, 500));

    setActiveSemester(semester);
    setSemesterLoading(false);
  };

  const filteredCourses = getFilteredCourses();

  // Calculate GPA and stats for mobile quick stats
  const calculateGPAAndStats = () => {
    const coursesWithGrades = filteredCourses.filter(c =>
      c.grade_letter &&
      c.grade_letter !== 'N/A' &&
      !c.grade_letter.toLowerCase().includes('incomplete') &&
      !c.grade_letter.toLowerCase().includes('withdraw')
    );

    if (coursesWithGrades.length === 0) return null;

    const gradeToGPA = (grade: string) => {
      const letterGrade = grade.toString().toUpperCase().replace(/[+-]/g, '');
      switch (letterGrade) {
        case 'A': return 4.0;
        case 'B': return 3.0;
        case 'C': return 2.0;
        case 'D': return 1.0;
        case 'F': return 0.0;
        default: return null;
      }
    };

    const gpaValues = coursesWithGrades
      .map(c => gradeToGPA(c.grade_letter!))
      .filter((gpa): gpa is Exclude<typeof gpa, null> => gpa !== null);

    if (gpaValues.length === 0) return null;

    const gpa = (gpaValues.reduce((sum, val) => sum + val, 0 as number) as number) / gpaValues.length;
    const gpaPercentage = (gpa / 4.0) * 100;

    return {
      gpa: gpa.toFixed(2),
      gpaPercentage,
      totalCourses: filteredCourses.length,
      semester: activeSemester === 'current' ? 'Current Semester' : 'Last Semester'
    };
  };

  const stats = calculateGPAAndStats();

  return (
    <div suppressHydrationWarning>
      <Header title="Courses" />
      <Breadcrumb />

      <div className="px-4 md:px-6 py-4 md:py-6">


        {currentCoursesData.error && (
          <div className="mb-4 rounded-md bg-yellow-50 p-4 text-xs text-[var(--text-primary)] leading-tight">
            Course data error: {currentCoursesData.error}
          </div>
        )}

        {/* Mobile: GPA Card and Quick Stats - Only on mobile */}
        {!currentCoursesData.loading && stats && (
          <div className="md:hidden mb-4">
            {/* 2-over-1 Grid Layout with Single Card */}
            <div className="bg-[var(--card)] rounded-2xl shadow-sm p-5">
              <div className="grid grid-cols-2 gap-4">
                {/* Left Column: Stacked Stats */}
                <div className="flex flex-col gap-4">
                  {/* Courses */}
                  <div className="pb-4 border-b border-[var(--border)]">
                    <div className="text-xs text-[var(--text-secondary)] mb-1">Courses</div>
                    <div className="text-2xl font-bold text-[var(--text-primary)]">{stats.totalCourses}</div>
                  </div>

                  {/* Semester */}
                  <div className="pt-0">
                    <div className="text-xs text-[var(--text-secondary)] mb-1">Semester</div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">{activeSemester === 'current' ? 'Current' : 'Last'}</div>
                  </div>
                </div>

                {/* Right Column: GPA (Full Height) */}
                <div className="flex flex-col justify-center border-l border-[var(--border)] pl-4">
                  <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-2">Current GPA</div>
                  <div className="text-4xl font-bold text-[var(--glide-blue)] mb-3">
                    {stats.gpa}
                  </div>
                  <div className="w-full bg-[var(--muted)] rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-300 bg-[var(--glide-blue)]"
                      style={{ width: `${Math.min(stats.gpaPercentage, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search and Filter - Hidden on mobile */}
        {!currentCoursesData.loading && filteredCourses.length > 0 && (
          <div className="hidden md:block mb-4 md:mb-6">
            <SearchAndFilter
              searchValue={courseSearch}
              onSearchChange={setCourseSearch}
              searchPlaceholder="Search courses..."
              showSort={true}
              sortValue={sortOption}
              onSortChange={setSortOption}
              sortOptions={[
                { value: 'name-asc', label: 'Name (A-Z)' },
                { value: 'name-desc', label: 'Name (Z-A)' },
                { value: 'code-asc', label: 'Course Code (A-Z)' },
                { value: 'code-desc', label: 'Course Code (Z-A)' },
                { value: 'grade-desc', label: 'Grade (High to Low)' },
                { value: 'grade-asc', label: 'Grade (Low to High)' }
              ]}
              showFilter={true}
              filterValue={gradeFilter}
              onFilterChange={setGradeFilter}
              filterOptions={[
                { value: 'all', label: 'All Grades' },
                { value: 'graded', label: 'Graded' },
                { value: 'ungraded', label: 'Ungraded' },
                { value: 'high-grade', label: 'High Grade (90%+)' },
                { value: 'medium-grade', label: 'Medium Grade (70-89%)' },
                { value: 'low-grade', label: 'Low Grade (<70%)' }
              ]}
            />
          </div>
        )}

        {/* Main Content */}
        <div className="bg-[var(--white-grey)] rounded-2xl md:rounded-lg md:shadow-sm md:p-8 p-4 pt-4 md:pt-0">
          <div className="hidden md:block mb-8 pt-8 pb-2 pl-5">
            <div className="flex items-center">
              <h1 className="text-3xl text-[var(--text-primary)] leading-tight font-bold">Your Courses</h1>
              {/* GPA Display - Aligned with Grade column */}
              {filteredCourses.length > 0 && (() => {
                const coursesWithGrades = filteredCourses.filter(c =>
                  c.grade_letter &&
                  c.grade_letter !== 'N/A' &&
                  !c.grade_letter.toLowerCase().includes('incomplete') &&
                  !c.grade_letter.toLowerCase().includes('withdraw')
                );

                if (coursesWithGrades.length === 0) return null;

                const gradeToGPA = (grade: string) => {
                  const letterGrade = grade.toString().toUpperCase().replace(/[+-]/g, '');
                  switch (letterGrade) {
                    case 'A': return 4.0;
                    case 'B': return 3.0;
                    case 'C': return 2.0;
                    case 'D': return 1.0;
                    case 'F': return 0.0;
                    default: return null;
                  }
                };

                const gpaValues = coursesWithGrades
                  .map(c => gradeToGPA(c.grade_letter!))
                  .filter((gpa): gpa is Exclude<typeof gpa, null> => gpa !== null);

                if (gpaValues.length === 0) return null;

                const gpa = (gpaValues.reduce((sum, val) => sum + val, 0 as number) as number) / gpaValues.length;

                return (
                  <div className="flex items-center gap-2.5 ml-auto mr-9 text-right">
                    <span className="text-xl font-medium text-[var(--text-secondary)]">GPA</span>
                    <span className="text-xl font-bold text-[var(--glide-blue)]">
                      {gpa.toFixed(2)}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          <StyledDataTable
            loading={currentCoursesData.loading || semesterLoading}
          columns={[
            { key: 'courseCode', label: 'Course Code' },
            { key: 'courseName', label: 'Course Name' },
            { key: 'instructor', label: 'Instructor' },
            { key: 'grade', label: 'Grade' }
          ]}
          data={filteredCourses.map(course => ({
            id: course.id,
            courseCode: createStyledContent.pill(course.course_code),
            courseName: createStyledContent.text(course.displayName || course.name, { bold: true }),
            instructor: createStyledContent.text(
              course.teachers && course.teachers.length > 0
                ? course.teachers[0].display_name
                : 'No instructor',
              { bold: true }
            ),
            grade: createStyledContent.emphasized(
              course.grade !== null && course.grade !== undefined
                ? `${Math.round(course.grade)}%`
                : '--'
            ),
            _course: course
          }))}
          onRowClick={(row) => {
            const course = row._course as Course;
            router.push(`/courses/${course.id}`);
          }}
          emptyMessage={`No courses found for ${activeSemester === 'current' ? 'current' : 'last'} semester.`}
          mobileCardRenderer={(row) => {
            const course = row._course as Course;
            const gradeValue = course.grade !== null && course.grade !== undefined
              ? Math.round(course.grade)
              : null;

            return (
              <div
                className="bg-[var(--card)] rounded-2xl shadow-sm active:scale-[0.98] transition-transform duration-150 cursor-pointer"
                onClick={() => router.push(`/courses/${course.id}`)}
                style={{ minHeight: '88px' }}
              >
                <div className="p-4 flex items-center justify-between">
                  <div className="flex-1 min-w-0 pr-3">
                    {/* Course name - primary text */}
                    <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1 truncate" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif' }}>
                      {course.displayName || course.name}
                    </h3>

                    {/* Course code - secondary text */}
                    <p className="text-sm text-[var(--text-secondary)] mb-2" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif' }}>
                      {course.course_code}
                    </p>

                    {/* Instructor - tertiary text */}
                    {course.teachers && course.teachers.length > 0 && (
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {course.teachers[0].display_name}
                      </p>
                    )}
                  </div>

                  {/* Right side: Grade pill and chevron */}
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {/* Grade pill badge - matches desktop course code style */}
                    {gradeValue !== null ? (
                      <div className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-full">
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {gradeValue}%
                        </span>
                      </div>
                    ) : (
                      <div className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-full">
                        <span className="text-sm font-medium text-[var(--text-secondary)]">
                          --
                        </span>
                      </div>
                    )}

                    {/* Chevron */}
                    <ChevronRight className="h-5 w-5 text-gray-300" />
                  </div>
                </div>
              </div>
            );
          }}
          bottomContent={
            <div className="flex gap-3 md:gap-4">
              {activeSemester === 'current' ? (
                <button
                  type="button"
                  onClick={() => handleSemesterSwitch('last')}
                  disabled={semesterLoading}
                  className={`flex-1 py-3 px-4 md:px-6 rounded-xl md:rounded-lg font-medium transition-all cursor-pointer bg-[var(--glide-blue-20)] text-[var(--glide-blue)] active:scale-[0.98] ${semesterLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif' }}
                >
                  {semesterLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin"></div>
                      <span className="hidden sm:inline">Loading...</span>
                    </div>
                  ) : (
                    'Last Semester'
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSemesterSwitch('current')}
                  disabled={semesterLoading}
                  className={`flex-1 py-3 px-4 md:px-6 rounded-xl md:rounded-lg font-medium transition-all cursor-pointer bg-[var(--glide-blue-20)] text-[var(--glide-blue)] active:scale-[0.98] ${semesterLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif' }}
                >
                  {semesterLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-[var(--glide-blue)] border-t-transparent rounded-full animate-spin"></div>
                      <span className="hidden sm:inline">Loading...</span>
                    </div>
                  ) : (
                    'Current Semester'
                  )}
                </button>
              )}
            </div>
          }
          />
        </div>

        {/* Debug Info - only show in development */}
        {isDevelopment() && currentCoursesData.source && (
          <div
            className={`mt-4 text-xs text-[var(--text-primary)] leading-tight px-3 py-1 rounded-full inline-block ${
              currentCoursesData.source === 'database'
                ? 'bg-green-100'
                : 'bg-yellow-100'
            }`}
          >
            ⚡ Loaded from {currentCoursesData.source}
            {currentCoursesData.data?.timing && ` in ${currentCoursesData.data.timing.totalTimeMs}ms`}
          </div>
        )}
      </div>
    </div>
  );
};

export default CoursesPage;