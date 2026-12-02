import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, RefreshControl } from "react-native";
import { router } from "expo-router";

import { apiService, DiscussionTopic } from "../../../config/api";
import { DiscussionItem, DiscussionItemSkeleton } from "../../../components/dashboard/DiscussionItem";
import { useCourseContext } from "./_context";

export default function CourseDiscussionsScreen() {
  const { courseId, courseName, courseColor } = useCourseContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [discussions, setDiscussions] = useState<DiscussionTopic[]>([]);

  const fetchDiscussions = async () => {
    try {
      const courseDiscussions = await apiService.getCourseDiscussions(courseId).catch(() => []);
      const safeDiscussions = Array.isArray(courseDiscussions) ? courseDiscussions : [];
      // Sort by pinned first, then by date (newest first)
      const sortedDiscussions = [...safeDiscussions].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        const dateA = a.postedAt ? new Date(a.postedAt).getTime() : 0;
        const dateB = b.postedAt ? new Date(b.postedAt).getTime() : 0;
        return dateB - dateA;
      });
      setDiscussions(sortedDiscussions);
    } catch (error) {
      console.error("Error fetching discussions:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (courseId) {
      fetchDiscussions();
    }
  }, [courseId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDiscussions();
  };

  const openDiscussion = (discussion: DiscussionTopic) => {
    router.push({
      pathname: "/discussion/[courseId]/[topicId]",
      params: {
        courseId,
        topicId: discussion.id,
        courseName,
        courseColor,
      },
    });
  };

  if (loading) {
    return (
      <ScrollView
        className="flex-1 bg-primary-50 dark:bg-background-dark"
        contentContainerStyle={{ padding: 16 }}
      >
        {[1, 2, 3].map((i) => (
          <DiscussionItemSkeleton key={i} />
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {discussions.length > 0 ? (
        discussions.map((discussion) => (
          <DiscussionItem
            key={discussion.id}
            discussion={discussion}
            onPress={() => openDiscussion(discussion)}
            showCourseInfo={false}
          />
        ))
      ) : (
        <View className="bg-white dark:bg-primary-700 rounded-xl p-6 items-center">
          <Text className="text-primary-500 dark:text-primary-400 text-center">
            No discussions for this course
          </Text>
        </View>
      )}
    </ScrollView>
  );
}
