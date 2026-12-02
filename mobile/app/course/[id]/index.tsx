import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { apiService, Course, Announcement, Assignment } from "../../../config/api";
import { AnnouncementItem } from "../../../components/dashboard/AnnouncementItem";
import { AnnouncementModal } from "../../../components/dashboard/AnnouncementModal";
import { AssignmentItem } from "../../../components/dashboard/AssignmentItem";
import { getCourseColor, darkenColor } from "../../../components/dashboard";
import { useCourseContext } from "./_context";

export default function CourseHomeScreen() {
  const { courseId, courseName, courseColor } = useCourseContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [course, setCourse] = useState<Course | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);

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

  const fetchCourseData = async () => {
    try {
      // Fetch course-specific data using dedicated endpoints
      const [courseAnnouncements, courseAssignments, courses] = await Promise.all([
        apiService.getCourseAnnouncements(courseId).catch(() => []),
        apiService.getCourseAssignments(courseId).catch(() => []),
        apiService.getCoursesWithGrades().catch(() => []),
      ]);

      // Ensure we have arrays
      const safeAnnouncements = Array.isArray(courseAnnouncements) ? courseAnnouncements : [];
      const safeAssignments = Array.isArray(courseAssignments) ? courseAssignments : [];
      const safeCourses = Array.isArray(courses) ? courses : [];

      // Find this course
      const currentCourse = safeCourses.find((c) => String(c.id) === courseId);
      if (currentCourse) {
        setCourse(currentCourse);
      }

      // Set announcements (limit to 3 for home view)
      setAnnouncements(safeAnnouncements.slice(0, 3));

      // Filter to only show truly upcoming assignments (due in the future and not completed)
      const now = new Date();
      const upcomingAssignments = safeAssignments
        .filter((a) => {
          const isCompleted = a.submissionStatus === "graded" || a.submissionStatus === "submitted";
          if (isCompleted) return false;
          if (!a.dueAt) return true; // Include assignments with no due date
          return new Date(a.dueAt) >= now;
        })
        .sort((a, b) => {
          const dateA = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
          const dateB = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
          return dateA - dateB;
        })
        .slice(0, 5);

      setAssignments(upcomingAssignments);
    } catch (error) {
      console.error("Error fetching course data:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (courseId) {
      fetchCourseData();
    }
  }, [courseId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchCourseData();
  };

  const accentColor = darkenColor(courseColor, 60);

  if (loading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  return (
    <>
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Course Info Card */}
      {course && (
        <View
          className="rounded-xl p-4 mb-4 shadow-sm"
          style={{ backgroundColor: courseColor || getCourseColor(courseId) }}
        >
          <Text className="text-lg font-semibold mb-2" style={{ color: accentColor }}>
            {course.displayName || course.name}
          </Text>
          <View className="flex-row items-center mb-1">
            <Ionicons name="code-outline" size={16} color={accentColor} />
            <Text className="text-sm ml-2" style={{ color: accentColor, opacity: 0.8 }}>
              {course.courseCode || course.course_code}
            </Text>
          </View>
          {course.teacherName && (
            <View className="flex-row items-center mb-1">
              <Ionicons name="person-outline" size={16} color={accentColor} />
              <Text className="text-sm ml-2" style={{ color: accentColor, opacity: 0.8 }}>
                {course.teacherName}
              </Text>
            </View>
          )}
          {/* Grade Row */}
          {course.grade?.has_grade && (
            <View
              className="flex-row items-center mt-2 pt-2 border-t"
              style={{ borderTopColor: accentColor + "30" }}
            >
              <Text className="text-sm" style={{ color: accentColor, opacity: 0.8 }}>
                Current Grade:
              </Text>
              <Text className="text-lg font-bold ml-2" style={{ color: accentColor }}>
                {course.grade.score !== null ? `${Math.round(course.grade.score)}%` : "N/A"}
              </Text>
              {course.grade.letter && (
                <Text className="text-sm ml-1" style={{ color: accentColor, opacity: 0.8 }}>
                  ({course.grade.letter})
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      {/* See All Grades Button */}
      <TouchableOpacity
        onPress={() => router.push({
          pathname: "/course/[id]/grades",
          params: { id: courseId, name: courseName, color: courseColor },
        })}
        className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-4 shadow-sm flex-row items-center justify-between"
      >
        <View className="flex-row items-center">
          <Ionicons name="stats-chart-outline" size={20} color={accentColor} />
          <Text className="text-base font-medium text-primary-900 dark:text-white ml-3">
            See All Grades
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
      </TouchableOpacity>

      {/* Upcoming Assignments */}
      <View className="mb-4">
        <Text className="text-base font-semibold text-primary-900 dark:text-white mb-3">
          Upcoming Assignments
        </Text>
        {assignments.length > 0 ? (
          <View className="bg-white dark:bg-primary-700 rounded-xl px-4 shadow-sm">
            {assignments.map((assignment) => (
              <AssignmentItem
                key={assignment.id}
                assignment={assignment}
                showCourseInfo={false}
                onPress={() => openAssignment(assignment)}
              />
            ))}
          </View>
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
            <Text className="text-primary-500 dark:text-primary-400 text-center">
              You're all caught up! Great job!
            </Text>
          </View>
        )}
      </View>

      {/* Recent Announcements */}
      <View className="mb-4">
        <Text className="text-base font-semibold text-primary-900 dark:text-white mb-3">
          Recent Announcements
        </Text>
        {announcements.length > 0 ? (
          announcements.map((announcement) => (
            <AnnouncementItem
              key={announcement.id}
              announcement={announcement}
              onPress={() => {
                setSelectedAnnouncement(announcement);
                setAnnouncementModalVisible(true);
              }}
            />
          ))
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
            <Text className="text-primary-500 dark:text-primary-400 text-center">
              No announcements yet
            </Text>
          </View>
        )}
      </View>
    </ScrollView>

    <AnnouncementModal
      announcement={selectedAnnouncement}
      visible={announcementModalVisible}
      onClose={() => setAnnouncementModalVisible(false)}
    />
    </>
  );
}
