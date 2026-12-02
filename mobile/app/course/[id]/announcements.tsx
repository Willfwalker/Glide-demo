import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, RefreshControl } from "react-native";

import { apiService, Announcement } from "../../../config/api";
import { AnnouncementItem, AnnouncementItemSkeleton } from "../../../components/dashboard/AnnouncementItem";
import { AnnouncementModal } from "../../../components/dashboard/AnnouncementModal";
import { useCourseContext } from "./_context";

export default function CourseAnnouncementsScreen() {
  const { courseId } = useCourseContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const fetchAnnouncements = async () => {
    try {
      // Use course-specific endpoint for better reliability
      const courseAnnouncements = await apiService.getCourseAnnouncements(courseId).catch(() => []);
      const safeAnnouncements = Array.isArray(courseAnnouncements) ? courseAnnouncements : [];
      setAnnouncements(safeAnnouncements);
    } catch (error) {
      console.error("Error fetching announcements:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (courseId) {
      fetchAnnouncements();
    }
  }, [courseId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnnouncements();
  };

  const openAnnouncement = (announcement: Announcement) => {
    setSelectedAnnouncement(announcement);
    setModalVisible(true);
  };

  if (loading) {
    return (
      <ScrollView
        className="flex-1 bg-primary-50 dark:bg-background-dark"
        contentContainerStyle={{ padding: 16 }}
      >
        {[1, 2, 3].map((i) => (
          <AnnouncementItemSkeleton key={i} />
        ))}
      </ScrollView>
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
        {announcements.length > 0 ? (
          announcements.map((announcement) => (
            <AnnouncementItem
              key={announcement.id}
              announcement={announcement}
              onPress={() => openAnnouncement(announcement)}
            />
          ))
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-6 items-center">
            <Text className="text-primary-500 dark:text-primary-400 text-center">
              No announcements for this course
            </Text>
          </View>
        )}
      </ScrollView>

      <AnnouncementModal
        announcement={selectedAnnouncement}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
}
