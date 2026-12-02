import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { apiService, Course, Assignment } from "../../../config/api";
import { useCourseContext } from "./_context";
import { formatDueDate } from "../../../utils";
import { darkenColor } from "../../../components/dashboard";

export default function CourseGradesScreen() {
  const { courseId, courseName, courseColor } = useCourseContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [course, setCourse] = useState<Course | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const fetchGradeData = async () => {
    try {
      const [courses, courseAssignments] = await Promise.all([
        apiService.getCoursesWithGrades().catch(() => []),
        apiService.getCourseAssignments(courseId).catch(() => []),
      ]);

      const safeCourses = Array.isArray(courses) ? courses : [];
      const safeAssignments = Array.isArray(courseAssignments) ? courseAssignments : [];

      const currentCourse = safeCourses.find((c) => String(c.id) === courseId);
      if (currentCourse) {
        setCourse(currentCourse);
      }

      setAssignments(safeAssignments);
    } catch (error) {
      console.error("Error fetching grade data:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (courseId) {
      fetchGradeData();
    }
  }, [courseId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchGradeData();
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

  const getGradeColor = (percentage: number | null): string => {
    if (percentage === null) return "#94A3B8";
    if (percentage >= 90) return "#10B981";
    if (percentage >= 80) return "#3B82F6";
    if (percentage >= 70) return "#F59E0B";
    if (percentage >= 60) return "#F97316";
    return "#EF4444";
  };

  const getLetterGrade = (percentage: number | null): string => {
    if (percentage === null) return "-";
    if (percentage >= 93) return "A";
    if (percentage >= 90) return "A-";
    if (percentage >= 87) return "B+";
    if (percentage >= 83) return "B";
    if (percentage >= 80) return "B-";
    if (percentage >= 77) return "C+";
    if (percentage >= 73) return "C";
    if (percentage >= 70) return "C-";
    if (percentage >= 67) return "D+";
    if (percentage >= 63) return "D";
    if (percentage >= 60) return "D-";
    return "F";
  };

  const accentColor = darkenColor(courseColor, 50);

  if (loading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  const currentGrade = course?.grade?.score;
  const letterGrade = course?.grade?.letter || getLetterGrade(currentGrade ?? null);
  const gradeColor = getGradeColor(currentGrade ?? null);

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Overall Grade Card */}
      <View className="bg-white dark:bg-primary-700 rounded-xl p-6 mb-4 shadow-sm items-center">
        <Text className="text-sm text-primary-500 dark:text-primary-400 mb-2">
          Current Grade
        </Text>
        {course?.grade?.has_grade && currentGrade !== null ? (
          <>
            <View className="flex-row items-end mb-1">
              <Text
                className="text-5xl font-bold"
                style={{ color: gradeColor }}
              >
                {Math.round(currentGrade!)}
              </Text>
              <Text
                className="text-2xl font-semibold mb-1"
                style={{ color: gradeColor }}
              >
                %
              </Text>
            </View>
            <View
              className="px-4 py-1 rounded-full"
              style={{ backgroundColor: gradeColor + "20" }}
            >
              <Text className="text-lg font-semibold" style={{ color: gradeColor }}>
                {letterGrade}
              </Text>
            </View>
          </>
        ) : (
          <View className="items-center">
            <Ionicons name="school-outline" size={48} color="#9CA3AF" />
            <Text className="text-primary-500 dark:text-primary-400 mt-2">
              No grade available yet
            </Text>
          </View>
        )}
      </View>

      {/* Assignments List */}
      <View className="mb-4">
        <Text className="text-base font-semibold text-primary-900 dark:text-white mb-3">
          Assignments
        </Text>
        {assignments.length > 0 ? (
          <View className="bg-white dark:bg-primary-700 rounded-xl shadow-sm">
            {assignments.map((assignment, index) => {
              const hasGrade = assignment.score !== null && assignment.score !== undefined;
              const isGraded = assignment.gradeInfo?.graded || assignment.submissionStatus === "graded";
              const isSubmitted = assignment.gradeInfo?.submitted || assignment.submissionStatus === "submitted";
              const isMissing = assignment.gradeInfo?.missing;
              const isLate = assignment.gradeInfo?.late;

              // Calculate percentage if we have score and points
              let percentage: number | null = null;
              if (hasGrade && assignment.pointsPossible) {
                percentage = (assignment.score! / assignment.pointsPossible) * 100;
              }

              // Determine status color
              let statusColor = "#94A3B8"; // gray default
              let statusText = "Not submitted";
              if (isMissing) {
                statusColor = "#EF4444"; // red
                statusText = "Missing";
              } else if (isGraded && hasGrade) {
                statusColor = "#10B981"; // green
                statusText = `${assignment.score}/${assignment.pointsPossible || 0}`;
              } else if (isSubmitted) {
                statusColor = "#3B82F6"; // blue
                statusText = "Submitted";
              }

              // Use iOS orange for late graded items
              if (isGraded && hasGrade && isLate) {
                statusColor = "#FF9500"; // iOS orange
              }

              return (
                <TouchableOpacity
                  key={assignment.id}
                  activeOpacity={0.6}
                  onPress={() => openAssignment(assignment)}
                  className={`px-4 py-3 flex-row items-center ${
                    index !== assignments.length - 1
                      ? "border-b border-primary-100/80 dark:border-primary-600/50"
                      : ""
                  }`}
                >
                  <View className="flex-1 mr-2">
                    <Text
                      className="text-[16px] text-primary-900 dark:text-white"
                      numberOfLines={1}
                    >
                      {assignment.name}
                    </Text>
                    <Text className="text-[13px] text-primary-500 dark:text-primary-400 mt-0.5">
                      {assignment.pointsPossible
                        ? `${assignment.pointsPossible} pts`
                        : "No points"}
                      {percentage !== null && `  •  ${Math.round(percentage)}%`}
                      {!isSubmitted && !isGraded && !isMissing && assignment.dueAt && `  •  ${formatDueDate(assignment.dueAt)}`}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <Text style={{ color: statusColor }} className="text-[15px] font-medium mr-1">
                      {statusText}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#C7C7CC" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-6 items-center">
            <Text className="text-primary-500 dark:text-primary-400 text-center">
              No assignments yet
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
