import React, { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Linking, Modal, Pressable } from "react-native";
import { Tabs, useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/Colors";
import { useColorScheme } from "@/components/useColorScheme";
import { DiscussionProvider, useDiscussionContext } from "./_context";
import { formatDueDate } from "../../../../utils";
import { darkenColor } from "../../../../components/dashboard";

const DEFAULT_COURSE_COLOR = "#4169E1";

function getValidColor(color: string | undefined | null): string {
  if (!color || typeof color !== 'string') return DEFAULT_COURSE_COLOR;
  const hex = color.replace("#", "");
  if (!/^[0-9A-Fa-f]{3,8}$/.test(hex)) return DEFAULT_COURSE_COLOR;
  return color.startsWith("#") ? color : `#${color}`;
}

function TabBarIcon(props: {
  name: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
}) {
  return <Ionicons size={24} style={{ marginBottom: -3 }} {...props} />;
}

function DiscussionHeader() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { discussion, loading, courseColor } = useDiscussionContext();
  const [menuVisible, setMenuVisible] = useState(false);
  const accentColor = darkenColor(courseColor, 50);

  const isGraded = !!discussion?.assignmentId;
  const hasGrade = discussion?.score !== null && discussion?.score !== undefined;
  const isGradedStatus = discussion?.gradeInfo?.graded || discussion?.submissionStatus === "graded";
  const isSubmitted = discussion?.gradeInfo?.submitted || discussion?.submissionStatus === "submitted" || isGradedStatus;
  const isMissing = discussion?.gradeInfo?.missing;
  const isLate = discussion?.gradeInfo?.late;

  let statusText = "";
  let statusColor = "#8E8E93";
  let statusBgColor = "#8E8E9320";

  if (isGraded) {
    if (isMissing) {
      statusText = "Missing";
      statusColor = "#FF3B30";
      statusBgColor = "#FF3B3020";
    } else if (isGradedStatus && hasGrade) {
      statusText = "Graded";
      statusColor = isLate ? "#FF9500" : "#34C759";
      statusBgColor = isLate ? "#FF950020" : "#34C75920";
    } else if (isSubmitted) {
      statusText = "Submitted";
      statusColor = "#007AFF";
      statusBgColor = "#007AFF20";
    }
  }

  const handleOpenInCanvas = () => {
    setMenuVisible(false);
    if (discussion?.htmlUrl) {
      Linking.openURL(discussion.htmlUrl);
    }
  };

  return (
    <View
      className="bg-white dark:bg-primary-700 pb-4"
      style={{ paddingTop: insets.top + 8 }}
    >
      <View className="flex-row items-center px-4 mb-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="mr-3 p-1"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons
            name="chevron-back"
            size={28}
            color={Colors[colorScheme ?? "light"].text}
          />
        </TouchableOpacity>
        <Text
          className="text-sm text-primary-500 dark:text-primary-400 flex-1"
          numberOfLines={1}
        >
          {discussion?.courseName || "Course"}
        </Text>
        <View>
          <TouchableOpacity
            onPress={() => setMenuVisible(!menuVisible)}
            className="p-1"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={24}
              color={Colors[colorScheme ?? "light"].text}
            />
          </TouchableOpacity>

          {menuVisible && (
            <View
              style={{
                position: "absolute",
                top: 32,
                right: 0,
                backgroundColor: colorScheme === "dark" ? "#374151" : "#FFFFFF",
                borderRadius: 10,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 8,
                elevation: 5,
                minWidth: 160,
                zIndex: 1000,
              }}
            >
              <TouchableOpacity
                onPress={handleOpenInCanvas}
                disabled={!discussion?.htmlUrl}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  opacity: discussion?.htmlUrl ? 1 : 0.5,
                }}
              >
                <Ionicons name="open-outline" size={18} color="#007AFF" />
                <Text
                  style={{
                    fontSize: 15,
                    marginLeft: 10,
                    color: colorScheme === "dark" ? "#FFFFFF" : "#1F2937",
                  }}
                >
                  Open in Canvas
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {menuVisible && (
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: -1000,
            zIndex: 999,
          }}
          onPress={() => setMenuVisible(false)}
        />
      )}

      {loading ? (
        <View className="px-4 py-4">
          <ActivityIndicator size="small" color={accentColor} />
        </View>
      ) : discussion ? (
        <View className="px-4">
          <View className="flex-row items-center mb-2">
            {discussion.pinned && (
              <Ionicons name="pin" size={16} color="#FF9500" style={{ marginRight: 6 }} />
            )}
            {discussion.locked && (
              <Ionicons name="lock-closed" size={16} color="#8E8E93" style={{ marginRight: 6 }} />
            )}
            <Text
              className="text-xl font-semibold text-primary-900 dark:text-white flex-1"
              numberOfLines={2}
            >
              {discussion.title}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center gap-3">
            {isGraded && discussion.dueAt && (
              <View className="flex-row items-center">
                <Ionicons name="calendar-outline" size={14} color="#9CA3AF" />
                <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                  {formatDueDate(discussion.dueAt)}
                </Text>
              </View>
            )}

            {isGraded && (
              <View className="flex-row items-center">
                <Ionicons name="ribbon-outline" size={14} color="#9CA3AF" />
                <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                  {hasGrade
                    ? `${discussion.score}/${discussion.pointsPossible || 0}`
                    : `${discussion.pointsPossible || 0} pts`}
                </Text>
              </View>
            )}

            {statusText && (
              <View
                className="px-2 py-0.5 rounded-full"
                style={{ backgroundColor: statusBgColor }}
              >
                <Text className="text-xs font-medium" style={{ color: statusColor }}>
                  {statusText}
                </Text>
              </View>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function DiscussionTabsContent() {
  const { discussion } = useDiscussionContext();
  const courseColor = getValidColor(discussion?.courseColor);

  return (
    <View className="flex-1 bg-primary-50 dark:bg-background-dark">
      <DiscussionHeader />

      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: darkenColor(courseColor, 50),
          tabBarInactiveTintColor: "#9CA3AF",
          tabBarStyle: {
            backgroundColor: "#FFFFFF",
            borderTopColor: "rgba(0, 0, 0, 0.1)",
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Overview",
            tabBarIcon: ({ color }) => <TabBarIcon name="document-text-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="entries"
          options={{
            title: "Discussion",
            tabBarIcon: ({ color }) => <TabBarIcon name="chatbubbles-outline" color={color} />,
          }}
        />
      </Tabs>
    </View>
  );
}

export default function DiscussionLayout() {
  const { courseId, topicId, courseName, courseColor } = useLocalSearchParams<{
    courseId: string;
    topicId: string;
    courseName?: string;
    courseColor?: string;
  }>();

  return (
    <DiscussionProvider
      courseId={String(courseId || "")}
      topicId={String(topicId || "")}
      courseName={String(courseName || "")}
      courseColor={getValidColor(courseColor)}
    >
      <DiscussionTabsContent />
    </DiscussionProvider>
  );
}
