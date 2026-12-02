'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  FileText,
  Calendar,
  CheckSquare,
  BookOpen,
  Star,
  GraduationCap,
  LayoutDashboard,
  Clock
} from 'lucide-react'
import { getCurrentCoursesData, getAllAssignmentsData } from '@/services/api'
import { getCurrentSemesterCourses } from '@/utils/courseFilters'

interface Course {
  id: number
  name: string
  course_code: string
  term?: string
  teachers?: Array<{ display_name: string }>
  displayName?: string
}

interface Assignment {
  id: number
  name: string
  due_at: string | null
  points_possible?: number | null
  html_url?: string
  course_name?: string
  course_code?: string
  course_id?: number
  submission?: {
    submitted_at?: string
    score?: number
    grade?: string
    late?: boolean
    missing?: boolean
  }
}

// Helper function to get current semester info
const getCurrentSemesterInfo = () => {
  const now = new Date();
  const month = now.getMonth() + 1; // 0-indexed
  const year = now.getFullYear();

  // Fall: August - December (8-12)
  // Spring: January - July (1-7)
  if (month >= 8 && month <= 12) {
    return { year, term: 'Fall', code: `${year}FA` };
  } else {
    return { year, term: 'Spring', code: `${year}SP` };
  }
};

// Helper function to filter assignments to current semester
const getCurrentSemesterAssignments = (assignments: Assignment[]): Assignment[] => {
  if (!assignments || assignments.length === 0) return [];

  const currentSemester = getCurrentSemesterInfo();

  // Filter assignments that belong to current semester courses
  const currentSemesterAssignments = assignments.filter(assignment => {
    // Safely get assignment properties as strings
    const courseName = String(assignment.course_name || '');
    const courseCode = String(assignment.course_code || '');

    // Check if assignment's course contains the semester code (e.g., "2025FA" for Fall 2025)
    const hasCurrentSemesterCode =
      courseName.includes(currentSemester.code) ||
      courseCode.includes(currentSemester.code);

    // Also check for readable format (e.g., "Fall 2025")
    const hasCurrentSemesterReadable =
      (courseName.includes(currentSemester.term) && courseName.includes(String(currentSemester.year))) ||
      (courseCode.includes(currentSemester.term) && courseCode.includes(String(currentSemester.year)));

    const isCurrentSemester = hasCurrentSemesterCode || hasCurrentSemesterReadable;

    if (isCurrentSemester) {
    }

    return isCurrentSemester;
  });


  return currentSemesterAssignments;
};

interface NavigationItem {
  label: string
  path: string
  icon: React.ReactNode
}

export function EnhancedGlobalSearch() {
  const [open, setOpen] = React.useState(false)
  const [searchValue, setSearchValue] = React.useState('')
  const [courses, setCourses] = React.useState<Course[]>([])
  const [assignments, setAssignments] = React.useState<Assignment[]>([])
  const [coursesLoading, setCoursesLoading] = React.useState(false)
  const [assignmentsLoading, setAssignmentsLoading] = React.useState(false)
  const router = useRouter()

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Only trigger on Cmd+K (not Shift+Cmd+K)
      if (e.key === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = React.useCallback((command: () => void) => {
    setOpen(false)
    command()
  }, [])

  // Reset search when dialog closes
  React.useEffect(() => {
    if (!open) {
      setSearchValue('')
    }
  }, [open])

  // Load courses when modal opens
  React.useEffect(() => {
    if (open && courses.length === 0 && !coursesLoading) {
      loadCourses()
    }
  }, [open, courses.length, coursesLoading])

  // Load assignments when modal opens
  React.useEffect(() => {
    if (open && assignments.length === 0 && !assignmentsLoading) {
      loadAssignments()
    }
  }, [open, assignments.length, assignmentsLoading])

  const loadCourses = async () => {
    try {
      setCoursesLoading(true)
      const response = await getCurrentCoursesData() as any
      if (response && response.courses) {
        // Apply additional client-side filtering to ensure only current semester courses
        const currentSemesterCourses = getCurrentSemesterCourses(response.courses)
        setCourses(currentSemesterCourses)
      }
    } catch (error) {
      console.error('Failed to load courses for Command K:', error)
    } finally {
      setCoursesLoading(false)
    }
  }

  const loadAssignments = async () => {
    try {
      setAssignmentsLoading(true)
      const response = await getAllAssignmentsData(200, false) as any // Increased limit to account for filtering
      if (response && response.assignments) {
        // Filter to only include assignments with due dates for better relevance
        const assignmentsWithDueDates = response.assignments.filter((assignment: Assignment) => assignment.due_at)

        // Apply additional client-side filtering to ensure only current semester assignments
        const currentSemesterAssignments = getCurrentSemesterAssignments(assignmentsWithDueDates)
        setAssignments(currentSemesterAssignments)
      }
    } catch (error) {
      console.error('Failed to load assignments for Command K:', error)
    } finally {
      setAssignmentsLoading(false)
    }
  }

  // Fuzzy search function
  const fuzzyMatch = (text: string, query: string): number => {
    if (!query) return 1

    const textLower = text.toLowerCase()
    const queryLower = query.toLowerCase()

    // Exact match gets highest score
    if (textLower === queryLower) return 100

    // Starts with query gets high score
    if (textLower.startsWith(queryLower)) return 90

    // Contains query gets medium score
    if (textLower.includes(queryLower)) return 70

    // Fuzzy matching - check if all characters in query exist in text in order
    let textIndex = 0
    let queryIndex = 0
    let matches = 0

    while (textIndex < textLower.length && queryIndex < queryLower.length) {
      if (textLower[textIndex] === queryLower[queryIndex]) {
        matches++
        queryIndex++
      }
      textIndex++
    }

    // If all query characters were found in order, calculate score based on match ratio
    if (queryIndex === queryLower.length) {
      return Math.max(30, (matches / queryLower.length) * 50)
    }

    return 0
  }

  // Navigation items
  const navigationItems: NavigationItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Planning', path: '/todo', icon: <CheckSquare className="h-4 w-4" /> },
    { label: 'Calendar', path: '/calendar', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Study Center', path: '/study-center', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Courses', path: '/courses', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Assignments', path: '/assignments', icon: <FileText className="h-4 w-4" /> },
    { label: 'Settings', path: '/settings', icon: <Star className="h-4 w-4" /> },
  ]

  // Study center tools
  const studyCenterItems: NavigationItem[] = [
    { label: 'Learn', path: '/study-center/learn', icon: <BookOpen className="h-4 w-4" /> },
    // Resource Finder removed from UI (backend logic kept intact)
    // { label: 'Resource Finder', path: '/study-center/resource-finder', icon: <FileText className="h-4 w-4" /> },
    { label: 'Video Recommender', path: '/study-center/video-recommender', icon: <FileText className="h-4 w-4" /> },

    { label: 'Graphing Calculator', path: '/study-center/graphing-calculator', icon: <FileText className="h-4 w-4" /> },
    // Lecture Notetaker temporarily hidden from UI (backend logic kept intact)
    // { label: 'Lecture Summarizer', path: '/study-center/lecture-summarizer', icon: <FileText className="h-4 w-4" /> },
    { label: 'Flashcard Maker', path: '/study-center/flashcard-maker', icon: <FileText className="h-4 w-4" /> },
    { label: 'Study Guide Maker', path: '/study-center/study-guide-maker', icon: <FileText className="h-4 w-4" /> },
    { label: 'Practice Quiz Maker', path: '/study-center/practice-quiz-maker', icon: <FileText className="h-4 w-4" /> },
    { label: 'Outline Builder', path: '/study-center/outline-builder', icon: <FileText className="h-4 w-4" /> },
    { label: 'Timeline Builder', path: '/study-center/timeline-builder', icon: <FileText className="h-4 w-4" /> },
    // { label: 'Document Analyzer', path: '/study-center/document-analyzer', icon: <FileText className="h-4 w-4" /> },
    { label: 'Past Notes Viewer', path: '/study-center/past-notes-viewer', icon: <FileText className="h-4 w-4" /> },
    { label: 'Improve My Grade', path: '/study-center/improve-my-grade', icon: <FileText className="h-4 w-4" /> },
    { label: 'Chat About Notes', path: '/study-center/chat-about-notes', icon: <FileText className="h-4 w-4" /> },
    { label: 'Citation Generator', path: '/study-center/citation-generator', icon: <FileText className="h-4 w-4" /> },
    { label: 'Flashcards', path: '/study-center/flashcards', icon: <FileText className="h-4 w-4" /> },
    { label: 'Related Content', path: '/study-center/related-content', icon: <FileText className="h-4 w-4" /> },
    { label: 'Semantic Search', path: '/study-center/semantic-search', icon: <FileText className="h-4 w-4" /> },
    { label: 'Saved Study Guides', path: '/study-center/saved-study-guides', icon: <FileText className="h-4 w-4" /> },
    { label: 'Saved Practice Quizzes', path: '/study-center/saved-practice-quizzes', icon: <FileText className="h-4 w-4" /> },
    { label: 'Saved Bibliographies', path: '/study-center/saved-bibliographies', icon: <FileText className="h-4 w-4" /> },
    { label: 'Saved Outlines', path: '/study-center/saved-outlines', icon: <FileText className="h-4 w-4" /> },
  ]

  // Study techniques items
  const studyTechniquesItems: NavigationItem[] = [
    { label: 'Study Techniques', path: '/study-center/study-techniques', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Pomodoro Technique', path: '/study-center/study-techniques/pomodoro', icon: <FileText className="h-4 w-4" /> },
    { label: 'Active Recall', path: '/study-center/study-techniques/active-recall', icon: <FileText className="h-4 w-4" /> },
    { label: 'Spaced Repetition', path: '/study-center/study-techniques/spaced-repetition', icon: <FileText className="h-4 w-4" /> },
    { label: 'Deep Study', path: '/study-center/deep-study', icon: <FileText className="h-4 w-4" /> },
    { label: 'Refresh Study', path: '/study-center/refresh-study', icon: <FileText className="h-4 w-4" /> },
    { label: 'Feynman Technique', path: '/study-center/study-techniques/feynman', icon: <FileText className="h-4 w-4" /> },
    { label: 'Mind Mapping', path: '/study-center/study-techniques/mind-mapping', icon: <FileText className="h-4 w-4" /> },
    { label: 'Time Blocking', path: '/study-center/study-techniques/time-blocking', icon: <FileText className="h-4 w-4" /> },
    { label: 'Chunking', path: '/study-center/study-techniques/chunking', icon: <FileText className="h-4 w-4" /> },
    { label: 'Interleaving', path: '/study-center/study-techniques/interleaving', icon: <FileText className="h-4 w-4" /> },
    { label: 'Memory Palace', path: '/study-center/study-techniques/memory-palace', icon: <FileText className="h-4 w-4" /> },
  ]

  // Filter and sort items based on fuzzy search
  const filterAndSortItems = (items: NavigationItem[], query: string, defaultLimit?: number) => {
    if (!query.trim()) {
      return defaultLimit ? items.slice(0, defaultLimit) : items
    }

    return items
      .map(item => ({
        ...item,
        score: fuzzyMatch(item.label, query)
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10) // Limit results to top 10 matches
  }

  // Filter courses based on search
  const filterCourses = (courses: Course[], query: string) => {
    if (!query.trim()) {
      return courses.slice(0, 6) // Show first 6 courses when no search
    }

    return courses
      .map(course => {
        const displayName = course.displayName || course.name
        const courseCode = course.course_code || ''
        const teacherName = course.teachers?.[0]?.display_name || ''

        // Calculate scores for different fields
        const nameScore = fuzzyMatch(displayName, query)
        const codeScore = fuzzyMatch(courseCode, query)
        const teacherScore = fuzzyMatch(teacherName, query)

        // Use the highest score
        const maxScore = Math.max(nameScore, codeScore, teacherScore)

        return {
          ...course,
          score: maxScore
        }
      })
      .filter(course => course.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8) // Limit to top 8 course matches
  }

  // Filter assignments based on search
  const filterAssignments = (assignments: Assignment[], query: string) => {
    if (!query.trim()) {
      // When no search, show upcoming assignments (next 7 days) sorted by due date
      const now = new Date()
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

      return assignments
        .filter(assignment => {
          if (!assignment.due_at) return false
          const dueDate = new Date(assignment.due_at)
          return dueDate >= now && dueDate <= nextWeek
        })
        .sort((a, b) => new Date(a.due_at!).getTime() - new Date(b.due_at!).getTime())
        .slice(0, 5) // Show first 5 upcoming assignments
    }

    return assignments
      .map(assignment => {
        const assignmentName = assignment.name || ''
        const courseName = assignment.course_name || ''
        const courseCode = assignment.course_code || ''

        // Calculate scores for different fields
        const nameScore = fuzzyMatch(assignmentName, query)
        const courseNameScore = fuzzyMatch(courseName, query)
        const courseCodeScore = fuzzyMatch(courseCode, query)

        // Use the highest score
        const maxScore = Math.max(nameScore, courseNameScore, courseCodeScore)

        return {
          ...assignment,
          score: maxScore
        }
      })
      .filter(assignment => assignment.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6) // Limit to top 6 assignment matches
  }

  // Helper function to format assignment due dates
  const formatDueDate = (dueAt: string) => {
    const dueDate = new Date(dueAt)
    const now = new Date()
    const diffTime = dueDate.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays < 0) {
      return 'Overdue'
    } else if (diffDays === 0) {
      return 'Due today'
    } else if (diffDays === 1) {
      return 'Due tomorrow'
    } else if (diffDays <= 7) {
      return `Due in ${diffDays} days`
    } else {
      return dueDate.toLocaleDateString()
    }
  }

  const filteredNavigationItems = filterAndSortItems(navigationItems, searchValue)
  const filteredStudyCenterItems = filterAndSortItems(studyCenterItems, searchValue, 5)
  const filteredStudyTechniquesItems = filterAndSortItems(studyTechniquesItems, searchValue, 3)
  const filteredCourses = filterCourses(courses, searchValue)
  const filteredAssignments = filterAssignments(assignments, searchValue)

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search pages, courses, assignments, and tools..."
        value={searchValue}
        onValueChange={setSearchValue}
      />
      <CommandList>
        {filteredNavigationItems.length > 0 && (
          <CommandGroup heading="Navigation">
            {filteredNavigationItems.map((item) => (
              <CommandItem key={item.path} onSelect={() => runCommand(() => router.push(item.path))}>
                {item.icon}
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {filteredCourses.length > 0 && (
          <CommandGroup heading="Your Courses">
            {filteredCourses.map((course) => (
              <CommandItem
                key={course.id}
                onSelect={() => runCommand(() => router.push(`/courses/${course.id}`))}
              >
                <GraduationCap className="h-4 w-4" />
                <div className="flex flex-col">
                  <span>{course.displayName || course.name}</span>
                  {course.course_code && (
                    <span className="text-xs text-muted-foreground">{course.course_code}</span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {filteredAssignments.length > 0 && (
          <CommandGroup heading="Assignments">
            {filteredAssignments.map((assignment) => (
              <CommandItem
                key={assignment.id}
                onSelect={() => runCommand(() => router.push(`/courses/${assignment.course_id}/assignments/${assignment.id}`))}
              >
                <Clock className="h-4 w-4" />
                <div className="flex flex-col">
                  <span>{assignment.name}</span>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{assignment.course_code || assignment.course_name}</span>
                    {assignment.due_at && (
                      <>
                        <span>•</span>
                        <span>{formatDueDate(assignment.due_at)}</span>
                      </>
                    )}
                  </div>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {filteredStudyCenterItems.length > 0 && (
          <CommandGroup heading="Study Center Tools">
            {filteredStudyCenterItems.map((item) => (
              <CommandItem key={item.path} onSelect={() => runCommand(() => router.push(item.path))}>
                {item.icon}
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {filteredStudyTechniquesItems.length > 0 && (
          <CommandGroup heading="Study Techniques">
            {filteredStudyTechniquesItems.map((item) => (
              <CommandItem key={item.path} onSelect={() => runCommand(() => router.push(item.path))}>
                {item.icon}
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {filteredNavigationItems.length === 0 &&
         filteredCourses.length === 0 &&
         filteredAssignments.length === 0 &&
         filteredStudyCenterItems.length === 0 &&
         filteredStudyTechniquesItems.length === 0 && (
          <CommandEmpty>No results found.</CommandEmpty>
        )}
      </CommandList>
    </CommandDialog>
  )
}
