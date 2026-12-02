import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { useState, useEffect, useCallback } from "react";
import { router } from "expo-router";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { apiService, Assignment } from "../../config/api";
import { AssignmentItem, AssignmentItemSkeleton } from "../../components/dashboard";

type FilterType = "all" | "upcoming" | "completed" | "overdue";

export default function AssignmentsScreen() {
  const [filter, setFilter] = useState<FilterType>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const fetchAssignments = useCallback(async () => {
    try {
      const data = await apiService.getAssignments();
      setAssignments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching assignments:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAssignments();
    setRefreshing(false);
  };

  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: "All" },
    { id: "upcoming", label: "Upcoming" },
    { id: "completed", label: "Done" },
    { id: "overdue", label: "Overdue" },
  ];

  // Calculate stats
  const now = new Date();
  const threeDaysFromNow = new Date(now);
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

  const dueSoonCount = assignments.filter((a) => {
    if (!a.dueAt) return false;
    const due = new Date(a.dueAt);
    return due >= now && due <= threeDaysFromNow && a.submissionStatus !== "graded" && a.submissionStatus !== "submitted";
  }).length;

  const overdueCount = assignments.filter((a) => {
    if (!a.dueAt) return false;
    const due = new Date(a.dueAt);
    return due < now && a.submissionStatus !== "graded" && a.submissionStatus !== "submitted";
  }).length;

  // Filter assignments
  const filteredAssignments = assignments.filter((a) => {
    const due = a.dueAt ? new Date(a.dueAt) : null;
    const isCompleted = a.submissionStatus === "graded" || a.submissionStatus === "submitted";
    const isOverdue = due && due < now && !isCompleted;
    const isUpcoming = due && due >= now && !isCompleted;

    switch (filter) {
      case "upcoming":
        return isUpcoming;
      case "completed":
        return isCompleted;
      case "overdue":
        return isOverdue;
      default:
        return true;
    }
  });

  // Sort: upcoming first (by due date), then no due date, then past
  const sortedAssignments = [...filteredAssignments].sort((a, b) => {
    const dateA = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
    const dateB = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
    return dateA - dateB;
  });

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View className="p-4">
        {/* Header */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-primary-800 dark:text-white">
            Assignments
          </Text>
          <Text className="text-primary-500 dark:text-primary-300 mt-1">
            Track and manage your tasks
          </Text>
        </View>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-4"
        >
          <View className="flex-row gap-2">
            {filters.map((f) => (
              <TouchableOpacity
                key={f.id}
                onPress={() => setFilter(f.id)}
                className={`px-4 py-2 rounded-full ${
                  filter === f.id
                    ? "bg-accent"
                    : "bg-white dark:bg-primary-700"
                }`}
              >
                <Text
                  className={`font-medium ${
                    filter === f.id
                      ? "text-white"
                      : "text-primary-600 dark:text-primary-200"
                  }`}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Summary Cards */}
        <View className="flex-row gap-3 mb-6">
          <View className="flex-1 bg-orange-50 dark:bg-orange-900/20 p-3 rounded-xl">
            <View className="flex-row items-center gap-2">
              <FontAwesome name="clock-o" size={16} color="#F97316" />
              <Text className="text-orange-600 dark:text-orange-400 font-medium">
                {loading ? "-" : dueSoonCount} Due Soon
              </Text>
            </View>
          </View>
          <View className="flex-1 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl">
            <View className="flex-row items-center gap-2">
              <FontAwesome name="exclamation-circle" size={16} color="#EF4444" />
              <Text className="text-red-600 dark:text-red-400 font-medium">
                {loading ? "-" : overdueCount} Overdue
              </Text>
            </View>
          </View>
        </View>

        {/* Assignments List */}
        <View className="bg-white dark:bg-primary-700 rounded-xl">
          {loading ? (
            <View className="px-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <AssignmentItemSkeleton key={i} />
              ))}
            </View>
          ) : sortedAssignments.length === 0 ? (
            <View className="p-6">
              <Text className="text-primary-400 dark:text-primary-300 text-center">
                {filter === "all" ? "No assignments found" : `No ${filter} assignments`}
              </Text>
            </View>
          ) : (
            <View className="px-4">
              {sortedAssignments.map((assignment) => (
                <AssignmentItem
                  key={assignment.id}
                  assignment={assignment}
                  onPress={() => {
                    router.push({
                      pathname: "/assignment/[courseId]/[assignmentId]",
                      params: {
                        courseId: assignment.courseId,
                        assignmentId: assignment.id,
                        courseName: assignment.courseName,
                        courseColor: assignment.courseColor,
                      },
                    });
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
