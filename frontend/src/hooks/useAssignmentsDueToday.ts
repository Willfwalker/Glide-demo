import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useUserSettings } from '@/context/UserSettingsContext';
import { getAllAssignmentsData } from '@/services/api';
import { isToday, getUserTimezone } from '@/utils/dateUtils';
import { shouldCountAsSubmitted } from '@/utils/assignmentUtils';

interface Assignment {
  id: number;
  name: string;
  due_at: string | null;
  submission?: {
    submitted_at?: string;
    score?: number;
    grade?: string;
    late?: boolean;
    missing?: boolean;
    workflow_state?: string;
  };
  grade_info?: {
    score: number | null;
    grade: string | null;
    submitted_at: string | null;
    late: boolean;
    missing: boolean;
    graded: boolean;
    points_possible: number | null;
    percentage: string | null;
  };
}

interface AuthContextType {
  user: {
    uid: string;
    email: string;
    displayName?: string;
  } | null;
}

export function useAssignmentsDueToday() {
  const [count, setCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const { user } = useAuth() as AuthContextType;
  const { settings } = useUserSettings();
  
  useEffect(() => {
    let isMounted = true;
    
    const fetchAssignmentsDueToday = async () => {
      if (!user?.uid) {
        setCount(0);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Get user's timezone
        const userTimezone = getUserTimezone(settings.display);

        // Fetch all assignments
        const response = await getAllAssignmentsData(500, false);
        const assignments: Assignment[] = (response as any)?.assignments || [];

        // Filter for assignments due today that are not submitted
        const assignmentsDueToday = assignments.filter(assignment => {
          // Must have a due date and be due today
          if (!assignment.due_at || !isToday(assignment.due_at, userTimezone)) {
            return false;
          }

          // Must not be submitted (using the existing utility function)
          return !shouldCountAsSubmitted(assignment);
        });

        if (isMounted) {
          setCount(assignmentsDueToday.length);
        }
      } catch (err) {
        console.error('Error fetching assignments due today:', err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to fetch assignments');
          setCount(0);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    
    fetchAssignmentsDueToday();
    
    // Refresh every 5 minutes
    const interval = setInterval(fetchAssignmentsDueToday, 5 * 60 * 1000);
    
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user?.uid, settings.display]);
  
  return { count, loading, error };
}
