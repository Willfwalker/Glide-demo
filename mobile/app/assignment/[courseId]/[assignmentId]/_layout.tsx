import React, { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Linking, Modal, Pressable } from "react-native";
import { Tabs, useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/Colors";
import { useColorScheme } from "@/components/useColorScheme";
import { AssignmentProvider, useAssignmentContext } from "./_context";
import { formatDueDate } from "../../../../utils";
import { darkenColor } from "../../../../components/dashboard";

const DEFAULT_COURSE_COLOR = "#4169E1";

// Helper to validate and get a valid hex color
function getValidColor(color: string | undefined | null): string {
  if (!color || typeof color !== 'string') return DEFAULT_COURSE_COLOR;

  // Check if it's a valid hex color (3, 4, 6, or 8 characters after #)
  const hex = color.replace("#", "");
  if (!/^[0-9A-Fa-f]{3,8}$/.test(hex)) return DEFAULT_COURSE_COLOR;

  // Ensure it has a # prefix
  return color.startsWith("#") ? color : `#${color}`;
}

// Helper to determine if a color is light or dark
function isLightColor(hexColor: string): boolean {
  // Remove # if present and validate
  let hex = hexColor.replace("#", "");

  // Handle shorthand hex (e.g., #FFF -> #FFFFFF)
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }

  // If still invalid, assume dark
  if (hex.length < 6) return false;

  // Parse RGB values
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // Check for NaN
  if (isNaN(r) || isNaN(g) || isNaN(b)) return false;

  // Calculate relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Return true if light (luminance > 0.5)
  return luminance > 0.5;
}

function TabBarIcon(props: {
  name: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
}) {
  return <Ionicons size={24} style={{ marginBottom: -3 }} {...props} />;
}

function AssignmentHeader() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { assignment, loading, courseColor } = useAssignmentContext();
  const [menuVisible, setMenuVisible] = useState(false);
  const accentColor = darkenColor(courseColor, 50);

  // Grade and submission status
  const hasGrade = assignment?.score !== null && assignment?.score !== undefined;
  const isGraded = assignment?.gradeInfo?.graded || assignment?.submissionStatus === "graded";
  const isSubmitted = assignment?.gradeInfo?.submitted || assignment?.submissionStatus === "submitted" || isGraded;
  const isMissing = assignment?.gradeInfo?.missing;
  const isLate = assignment?.gradeInfo?.late;

  // Status display
  let statusText = "";
  let statusColor = "#8E8E93";
  let statusBgColor = "#8E8E9320";

  if (isMissing) {
    statusText = "Missing";
    statusColor = "#FF3B30";
    statusBgColor = "#FF3B3020";
  } else if (isGraded && hasGrade) {
    statusText = "Graded";
    statusColor = isLate ? "#FF9500" : "#34C759";
    statusBgColor = isLate ? "#FF950020" : "#34C75920";
  } else if (isSubmitted) {
    statusText = "Submitted";
    statusColor = "#007AFF";
    statusBgColor = "#007AFF20";
  }

  const handleOpenInCanvas = () => {
    setMenuVisible(false);
    if (assignment?.htmlUrl) {
      Linking.openURL(assignment.htmlUrl);
    }
  };

  return (
    <View
      className="bg-white dark:bg-primary-700 pb-4"
      style={{ paddingTop: insets.top + 8 }}
    >
        {/* Back button, course name, and more menu */}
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
            {assignment?.courseName || "Course"}
          </Text>
          {/* More options button */}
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

            {/* Popover Menu */}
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
                  disabled={!assignment?.htmlUrl}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    opacity: assignment?.htmlUrl ? 1 : 0.5,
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

        {/* Invisible overlay to close menu when tapping outside */}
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
      ) : assignment ? (
        <View className="px-4">
          {/* Assignment Title */}
          <Text
            className="text-xl font-semibold text-primary-900 dark:text-white mb-2"
            numberOfLines={2}
          >
            {assignment.name}
          </Text>

          {/* Meta row: Due date, Points, Status */}
          <View className="flex-row flex-wrap items-center gap-3">
            {/* Due date */}
            {assignment.dueAt && (
              <View className="flex-row items-center">
                <Ionicons name="calendar-outline" size={14} color="#9CA3AF" />
                <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                  {formatDueDate(assignment.dueAt)}
                </Text>
              </View>
            )}

            {/* Points */}
            <View className="flex-row items-center">
              <Ionicons name="ribbon-outline" size={14} color="#9CA3AF" />
              <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                {hasGrade
                  ? `${assignment.score}/${assignment.pointsPossible || 0}`
                  : `${assignment.pointsPossible || 0} pts`}
              </Text>
            </View>

            {/* Status badge */}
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

function AssignmentTabsContent() {
  const { assignment } = useAssignmentContext();
  const courseColor = getValidColor(assignment?.courseColor);

  return (
    <View className="flex-1 bg-primary-50 dark:bg-background-dark">
      <AssignmentHeader />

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
            title: "Description",
            tabBarIcon: ({ color }) => <TabBarIcon name="document-text-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="submission"
          options={{
            title: "Submission",
            tabBarIcon: ({ color }) => <TabBarIcon name="cloud-upload-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="feedback"
          options={{
            title: "Feedback",
            tabBarIcon: ({ color }) => <TabBarIcon name="chatbubbles-outline" color={color} />,
          }}
        />
      </Tabs>
    </View>
  );
}

export default function AssignmentLayout() {
  const { courseId, assignmentId, courseName, courseColor } = useLocalSearchParams<{
    courseId: string;
    assignmentId: string;
    courseName?: string;
    courseColor?: string;
  }>();

  return (
    <AssignmentProvider
      courseId={String(courseId || "")}
      assignmentId={String(assignmentId || "")}
      courseName={String(courseName || "")}
      courseColor={getValidColor(courseColor)}
    >
      <AssignmentTabsContent />
    </AssignmentProvider>
  );
}
