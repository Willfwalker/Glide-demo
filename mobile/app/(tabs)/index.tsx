import { View, Text, ScrollView, RefreshControl } from "react-native";
import { useState, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import { apiService, Course, Assignment, Announcement } from "../../config/api";
import {
  CourseCard,
  CourseCardSkeleton,
  AssignmentItem,
  AssignmentItemSkeleton,
  AnnouncementItem,
  AnnouncementItemSkeleton,
  AnnouncementModal,
  getCourseColor,
} from "../../components/dashboard";

export default function DashboardScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [hasCanvas, setHasCanvas] = useState<boolean | null>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();

  const fetchDashboardData = useCallback(async () => {
    try {
      // Check if user has Canvas credentials
      const credentials = await apiService.getCanvasCredentials();
      setHasCanvas(credentials.hasCanvasCredentials);

      if (!credentials.hasCanvasCredentials) {
        setLoading(false);
        return;
      }

      // Fetch data in parallel - use getCoursesWithGrades to get grades
      const [coursesData, favoritesData, assignmentsData, announcementsData] = await Promise.all([
        apiService.getCoursesWithGrades().catch(() => []),
        apiService.getFavoriteCourses().catch(() => []),
        apiService.getAssignments(10).catch(() => []),
        apiService.getAnnouncements().catch(() => []),
      ]);

      // Merge favorites colors with course data
      const coursesArray = Array.isArray(coursesData) ? coursesData : [];
      const favoritesArray = Array.isArray(favoritesData) ? favoritesData : [];

      // Create a map of favorite course IDs to their custom colors/names
      const favoritesMap = new Map(
        favoritesArray.map((fav) => [String(fav.id), { color: fav.color, displayName: fav.displayName }])
      );

      // Merge favorites data (colors, display names) with course data (grades, teachers)
      const mergedCourses = coursesArray.map((course) => {
        const favoriteData = favoritesMap.get(String(course.id));
        return {
          ...course,
          color: favoriteData?.color || course.color,
          displayName: favoriteData?.displayName || course.displayName,
        };
      });

      // Filter to only show favorite courses, or all if no favorites set
      const displayCourses = favoritesArray.length > 0
        ? mergedCourses.filter((course) => favoritesMap.has(String(course.id)))
        : mergedCourses;

      // Ensure we always have arrays
      setCourses(displayCourses);
      setAssignments(Array.isArray(assignmentsData) ? assignmentsData : []);
      setAnnouncements(Array.isArray(announcementsData) ? announcementsData : []);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch data when screen comes into focus (e.g., after changing course color)
  useFocusEffect(
    useCallback(() => {
      fetchDashboardData();
    }, [fetchDashboardData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  };

  // Calculate quick stats - use safe array access
  const now = new Date();
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const safeAssignments = assignments || [];
  const safeCourses = courses || [];
  const safeAnnouncements = announcements || [];

  const dueToday = safeAssignments.filter((a) => {
    if (!a.dueAt) return false;
    const due = new Date(a.dueAt);
    return due <= todayEnd && due >= now;
  }).length;

  const dueThisWeek = safeAssignments.filter((a) => {
    if (!a.dueAt) return false;
    const due = new Date(a.dueAt);
    return due <= weekEnd && due >= now;
  }).length;

  const upcomingAssignments = safeAssignments
    .filter((a) => {
      if (!a.dueAt) return true;
      return new Date(a.dueAt) >= now;
    })
    .slice(0, 5);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
    >
      <View className="p-4">
        {/* Welcome Section */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-primary-800 dark:text-white">
            {getGreeting()}, {profile?.displayName || "Student"}!
          </Text>
        </View>

        {/* Quick Stats */}
        <View className="flex-row gap-3 mb-6">
          <View className="flex-1 bg-white dark:bg-primary-700 p-4 rounded-xl shadow-sm">
            <Text className="text-primary-400 dark:text-primary-300 text-sm">
              Due Today
            </Text>
            <Text className="text-3xl font-bold text-primary-800 dark:text-white mt-1">
              {loading ? "-" : dueToday}
            </Text>
          </View>
          <View className="flex-1 bg-white dark:bg-primary-700 p-4 rounded-xl shadow-sm">
            <Text className="text-primary-400 dark:text-primary-300 text-sm">
              This Week
            </Text>
            <Text className="text-3xl font-bold text-primary-800 dark:text-white mt-1">
              {loading ? "-" : dueThisWeek}
            </Text>
          </View>
        </View>

        {/* Your Courses */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Your Courses
          </Text>
          {loading ? (
            <View>
              {[1, 2, 3, 4].map((i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </View>
          ) : hasCanvas === false ? (
            <View className="bg-white dark:bg-primary-700 rounded-xl p-6">
              <Text className="text-primary-500 dark:text-primary-400 text-center">
                Connect your Canvas account to see your courses
              </Text>
            </View>
          ) : safeCourses.length === 0 ? (
            <View className="bg-white dark:bg-primary-700 rounded-xl p-6">
              <Text className="text-primary-500 dark:text-primary-400 text-center">
                No courses found
              </Text>
            </View>
          ) : (
            <View>
              {safeCourses.slice(0, 6).map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  onPress={() => {
                    router.push({
                      pathname: "/course/[id]",
                      params: {
                        id: course.id,
                        name: course.displayName || course.name,
                        color: getCourseColor(course.id, course.color),
                      },
                    });
                  }}
                />
              ))}
            </View>
          )}
        </View>

        {/* Upcoming Assignments */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Upcoming Assignments
          </Text>
          <View className="bg-white dark:bg-primary-700 rounded-xl">
            {loading ? (
              <View className="px-4">
                {[1, 2, 3].map((i) => (
                  <AssignmentItemSkeleton key={i} />
                ))}
              </View>
            ) : hasCanvas === false ? (
              <View className="p-6">
                <Text className="text-primary-500 dark:text-primary-400 text-center">
                  Connect your Canvas account to see assignments
                </Text>
              </View>
            ) : upcomingAssignments.length === 0 ? (
              <View className="p-6">
                <Text className="text-primary-500 dark:text-primary-400 text-center">
                  You're all caught up! Great job!
                </Text>
              </View>
            ) : (
              <View className="px-4">
                {upcomingAssignments.map((assignment) => (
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

        {/* Recent Announcements */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-primary-800 dark:text-white mb-3">
            Recent Announcements
          </Text>
          {loading ? (
            <View>
              {[1, 2, 3].map((i) => (
                <AnnouncementItemSkeleton key={i} />
              ))}
            </View>
          ) : hasCanvas === false ? (
            <View className="bg-white dark:bg-primary-700 rounded-xl p-6">
              <Text className="text-primary-500 dark:text-primary-400 text-center">
                Connect your Canvas account to see announcements
              </Text>
            </View>
          ) : safeAnnouncements.length === 0 ? (
            <View className="bg-white dark:bg-primary-700 rounded-xl p-6">
              <Text className="text-primary-500 dark:text-primary-400 text-center">
                No recent announcements
              </Text>
            </View>
          ) : (
            <View>
              {safeAnnouncements.slice(0, 5).map((announcement) => (
                <AnnouncementItem
                  key={announcement.id}
                  announcement={announcement}
                  onPress={() => {
                    setSelectedAnnouncement(announcement);
                    setAnnouncementModalVisible(true);
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </View>

      {/* Announcement Modal */}
      <AnnouncementModal
        announcement={selectedAnnouncement}
        visible={announcementModalVisible}
        onClose={() => {
          setAnnouncementModalVisible(false);
          setSelectedAnnouncement(null);
        }}
      />
    </ScrollView>
  );
}
