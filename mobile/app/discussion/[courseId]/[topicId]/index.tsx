import React from "react";
import { View, Text, ScrollView, RefreshControl, Linking, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useDiscussionContext } from "./_context";
import { stripHtml, parseContentWithLinks, formatFullDate, formatPostedDate } from "../../../../utils";
import { darkenColor } from "../../../../components/dashboard";

export default function DiscussionOverviewScreen() {
  const { discussion, loading, error, refreshDiscussion, courseColor } = useDiscussionContext();
  const [refreshing, setRefreshing] = React.useState(false);
  const accentColor = darkenColor(courseColor, 50);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshDiscussion();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  if (error || !discussion) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center p-4">
        <Ionicons name="alert-circle-outline" size={48} color="#9CA3AF" />
        <Text className="text-primary-500 dark:text-primary-400 text-center mt-2">
          {error || "Discussion not found"}
        </Text>
      </View>
    );
  }

  const message = stripHtml(discussion.message || "");
  const isGraded = !!discussion.assignmentId;

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Discussion Details Card */}
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-4 shadow-sm">
        <Text className="text-base font-medium text-primary-900 dark:text-white mb-3">
          Details
        </Text>

        {/* Posted Date */}
        {discussion.postedAt && (
          <View className="flex-row items-start mb-3">
            <Ionicons name="time-outline" size={18} color="#9CA3AF" style={{ marginTop: 1 }} />
            <View className="ml-3 flex-1">
              <Text className="text-xs text-primary-400 dark:text-primary-500">Posted</Text>
              <Text className="text-sm text-primary-700 dark:text-primary-300">
                {formatFullDate(discussion.postedAt)}
              </Text>
            </View>
          </View>
        )}

        {/* Author */}
        {discussion.authorName && (
          <View className="flex-row items-start mb-3">
            <Ionicons name="person-outline" size={18} color="#9CA3AF" style={{ marginTop: 1 }} />
            <View className="ml-3 flex-1">
              <Text className="text-xs text-primary-400 dark:text-primary-500">Author</Text>
              <Text className="text-sm text-primary-700 dark:text-primary-300">
                {discussion.authorName}
              </Text>
            </View>
          </View>
        )}

        {/* Due Date (for graded discussions) */}
        {isGraded && discussion.dueAt && (
          <View className="flex-row items-start mb-3">
            <Ionicons name="calendar-outline" size={18} color="#9CA3AF" style={{ marginTop: 1 }} />
            <View className="ml-3 flex-1">
              <Text className="text-xs text-primary-400 dark:text-primary-500">Due Date</Text>
              <Text className="text-sm text-primary-700 dark:text-primary-300">
                {formatFullDate(discussion.dueAt)}
              </Text>
            </View>
          </View>
        )}

        {/* Points (for graded discussions) */}
        {isGraded && (
          <View className="flex-row items-start mb-3">
            <Ionicons name="ribbon-outline" size={18} color="#9CA3AF" style={{ marginTop: 1 }} />
            <View className="ml-3 flex-1">
              <Text className="text-xs text-primary-400 dark:text-primary-500">Points</Text>
              <Text className="text-sm text-primary-700 dark:text-primary-300">
                {discussion.pointsPossible ? `${discussion.pointsPossible} points possible` : "No points"}
              </Text>
            </View>
          </View>
        )}

        {/* Grade if available */}
        {discussion.score !== null && discussion.score !== undefined && (
          <View className="flex-row items-start">
            <Ionicons name="checkmark-circle-outline" size={18} color="#34C759" style={{ marginTop: 1 }} />
            <View className="ml-3 flex-1">
              <Text className="text-xs text-primary-400 dark:text-primary-500">Your Grade</Text>
              <Text className="text-sm font-medium text-green-600 dark:text-green-400">
                {discussion.score}/{discussion.pointsPossible || 0}
                {discussion.pointsPossible && (
                  <Text className="text-primary-500 dark:text-primary-400 font-normal">
                    {" "}({Math.round((discussion.score / discussion.pointsPossible) * 100)}%)
                  </Text>
                )}
              </Text>
            </View>
          </View>
        )}

        {/* Discussion Type Info */}
        <View className="flex-row items-start mt-3">
          <Ionicons name="chatbubbles-outline" size={18} color="#9CA3AF" style={{ marginTop: 1 }} />
          <View className="ml-3 flex-1">
            <Text className="text-xs text-primary-400 dark:text-primary-500">Type</Text>
            <Text className="text-sm text-primary-700 dark:text-primary-300">
              {discussion.discussionType === "threaded" ? "Threaded Discussion" : "Focused Discussion"}
              {discussion.requireInitialPost && " • Reply required to see others"}
            </Text>
          </View>
        </View>
      </View>

      {/* Description Card */}
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-4 shadow-sm">
        <Text className="text-base font-medium text-primary-900 dark:text-white mb-3">
          Description
        </Text>
        {message ? (
          <Text className="text-base text-primary-700 dark:text-primary-300 leading-6">
            {parseContentWithLinks(message).map((segment, index) => {
              if (segment.type === "link") {
                return (
                  <Text
                    key={index}
                    className="text-blue-500"
                    onPress={() => Linking.openURL(segment.value)}
                  >
                    {segment.value}
                  </Text>
                );
              }
              return <Text key={index}>{segment.value}</Text>;
            })}
          </Text>
        ) : (
          <Text className="text-base text-primary-400 dark:text-primary-500 italic">
            No description available
          </Text>
        )}
      </View>
    </ScrollView>
  );
}
