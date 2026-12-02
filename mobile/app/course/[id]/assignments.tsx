import React, { useEffect, useState, useMemo } from "react";
import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from "react-native";
import { router } from "expo-router";

import { apiService, Assignment } from "../../../config/api";
import { AssignmentItem, AssignmentItemSkeleton } from "../../../components/dashboard/AssignmentItem";
import { darkenColor } from "../../../components/dashboard";
import { useCourseContext } from "./_context";

type FilterType = "all" | "upcoming" | "missing" | "completed";

// Sort assignments by due date (earliest first)
function sortByDueDate(assignments: Assignment[], ascending = true): Assignment[] {
  return [...assignments].sort((a, b) => {
    if (!a.dueAt) return 1;
    if (!b.dueAt) return -1;
    const dateA = new Date(a.dueAt).getTime();
    const dateB = new Date(b.dueAt).getTime();
    return ascending ? dateA - dateB : dateB - dateA;
  });
}

// Check if assignment is submitted based on backend data
function isSubmitted(assignment: Assignment): boolean {
  return (
    assignment.gradeInfo?.submitted ||
    assignment.gradeInfo?.graded ||
    assignment.submissionStatus === "submitted" ||
    assignment.submissionStatus === "graded" ||
    (assignment.score !== null && assignment.score !== undefined)
  );
}

// Check if assignment is missing
function isMissing(assignment: Assignment): boolean {
  return assignment.gradeInfo?.missing || false;
}

// Check if assignment is upcoming (due in the future and not submitted)
function isUpcoming(assignment: Assignment): boolean {
  if (!assignment.dueAt) return false;
  if (isSubmitted(assignment) || isMissing(assignment)) return false;
  return new Date(assignment.dueAt) > new Date();
}

// Check if assignment is overdue (past due and not submitted)
function isOverdue(assignment: Assignment): boolean {
  if (!assignment.dueAt) return false;
  if (isSubmitted(assignment) || isMissing(assignment)) return false;
  return new Date(assignment.dueAt) < new Date();
}

export default function CourseAssignmentsScreen() {
  const { courseId, courseName, courseColor } = useCourseContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const fetchAssignments = async () => {
    try {
      const courseAssignments = await apiService.getCourseAssignments(courseId).catch(() => []);
      const safeAssignments = Array.isArray(courseAssignments) ? courseAssignments : [];
      setAssignments(safeAssignments);
    } catch (error) {
      console.error("Error fetching assignments:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (courseId) {
      fetchAssignments();
    }
  }, [courseId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAssignments();
  };

  const openAssignment = (assignment: Assignment) => {
    router.push({
      pathname: "/assignment/[courseId]/[assignmentId]",
      params: {
        courseId: courseId,
        assignmentId: assignment.id,
        courseName: courseName,
        courseColor: courseColor,
      },
    });
  };

  // Categorize and sort assignments
  const categorizedAssignments = useMemo(() => {
    const upcoming: Assignment[] = [];
    const overdue: Assignment[] = [];
    const missing: Assignment[] = [];
    const completed: Assignment[] = [];

    assignments.forEach((assignment) => {
      if (isMissing(assignment)) {
        missing.push(assignment);
      } else if (isSubmitted(assignment)) {
        completed.push(assignment);
      } else if (isUpcoming(assignment)) {
        upcoming.push(assignment);
      } else if (isOverdue(assignment)) {
        overdue.push(assignment);
      } else {
        // No due date - put in upcoming
        upcoming.push(assignment);
      }
    });

    return {
      upcoming: sortByDueDate(upcoming, true), // Earliest first
      overdue: sortByDueDate(overdue, false), // Most recent first
      missing: sortByDueDate(missing, false), // Most recent first
      completed: sortByDueDate(completed, false), // Most recent first
    };
  }, [assignments]);

  // Get filtered assignments based on active filter
  const filteredAssignments = useMemo(() => {
    switch (activeFilter) {
      case "upcoming":
        return [
          ...categorizedAssignments.upcoming,
          ...categorizedAssignments.overdue,
        ];
      case "missing":
        return categorizedAssignments.missing;
      case "completed":
        return categorizedAssignments.completed;
      case "all":
      default:
        // For "all", show in original order from API (posting order)
        return assignments;
    }
  }, [activeFilter, categorizedAssignments, assignments]);

  // Get counts for filter badges
  const counts = useMemo(() => ({
    all: assignments.length,
    upcoming: categorizedAssignments.upcoming.length + categorizedAssignments.overdue.length,
    missing: categorizedAssignments.missing.length,
    completed: categorizedAssignments.completed.length,
  }), [assignments.length, categorizedAssignments]);

  const filters: { key: FilterType; label: string }[] = [
    { key: "all", label: "All" },
    { key: "upcoming", label: "To Do" },
    { key: "missing", label: "Missing" },
    { key: "completed", label: "Done" },
  ];

  const accentColor = darkenColor(courseColor, 60);

  if (loading) {
    return (
      <ScrollView
        className="flex-1 bg-primary-50 dark:bg-background-dark"
        contentContainerStyle={{ padding: 16 }}
      >
        <View className="bg-white dark:bg-primary-700 rounded-xl px-4 shadow-sm">
          {[1, 2, 3, 4, 5].map((i) => (
            <AssignmentItemSkeleton key={i} showCourseInfo={false} />
          ))}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ paddingBottom: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Filter Tabs */}
      <View className="px-4 pt-4 pb-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {filters.map((filter) => {
            const isActive = activeFilter === filter.key;
            const count = counts[filter.key];
            return (
              <TouchableOpacity
                key={filter.key}
                onPress={() => setActiveFilter(filter.key)}
                activeOpacity={0.7}
                className={`px-4 py-2 rounded-full flex-row items-center ${
                  isActive
                    ? ""
                    : "bg-white dark:bg-primary-700"
                }`}
                style={isActive ? { backgroundColor: accentColor } : undefined}
              >
                <Text
                  className={`text-[14px] font-medium ${
                    isActive
                      ? "text-white"
                      : "text-primary-700 dark:text-primary-300"
                  }`}
                >
                  {filter.label}
                </Text>
                {count > 0 && (
                  <View
                    className={`ml-1.5 px-1.5 py-0.5 rounded-full min-w-[20px] items-center ${
                      isActive
                        ? "bg-white/20"
                        : "bg-primary-100 dark:bg-primary-600"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-medium ${
                        isActive
                          ? "text-white"
                          : "text-primary-600 dark:text-primary-300"
                      }`}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Assignments List */}
      <View className="px-4">
        {filteredAssignments.length > 0 ? (
          <View className="bg-white dark:bg-primary-700 rounded-xl px-4 shadow-sm">
            {filteredAssignments.map((assignment) => (
              <AssignmentItem
                key={assignment.id}
                assignment={assignment}
                onPress={() => openAssignment(assignment)}
                showCourseInfo={false}
              />
            ))}
          </View>
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-6 items-center">
            <Text className="text-primary-500 dark:text-primary-400 text-center">
              {activeFilter === "all"
                ? "No assignments for this course"
                : activeFilter === "upcoming"
                ? "No upcoming assignments"
                : activeFilter === "missing"
                ? "No missing assignments"
                : "No completed assignments"}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
