import React, { useState } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import { Tabs, useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/Colors";
import { useColorScheme } from "@/components/useColorScheme";
import { CourseProvider, useCourseContext } from "./_context";
import { darkenColor, ColorPickerModal, getCourseColor } from "../../../components/dashboard";
import { apiService } from "../../../config/api";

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

// Inner component that uses context for reactive color updates
function CourseLayoutInner() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { courseId, courseName, courseColor, setCourseColor } = useCourseContext();
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [savingColor, setSavingColor] = useState(false);

  const accentColor = darkenColor(courseColor, 60);

  const handleSelectColor = async (color: string) => {
    setSavingColor(true);
    try {
      // First ensure the course is a favorite
      await apiService.addFavoriteCourse(courseId).catch(() => {
        // Ignore if already a favorite
      });
      // Then update the color
      await apiService.updateCourseColor(courseId, color);
      if (setCourseColor) {
        setCourseColor(color);
      }
      setColorPickerVisible(false);
    } catch (error) {
      console.error("Error updating course color:", error);
      Alert.alert("Error", "Failed to update course color. Please try again.");
    } finally {
      setSavingColor(false);
    }
  };

  return (
    <View className="flex-1 bg-primary-50 dark:bg-background-dark">
      {/* Custom Header */}
      <View
        className="pb-3 pt-2 px-4"
        style={{ paddingTop: insets.top + 8 }}
      >
        <View className="flex-row items-center">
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
          <View className="flex-1">
            <Text
              className="text-xl font-semibold text-primary-900 dark:text-white"
              numberOfLines={1}
            >
              {courseName}
            </Text>
          </View>
          {/* Color Picker Button */}
          <TouchableOpacity
            onPress={() => setColorPickerVisible(true)}
            className="ml-2 p-2"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <View
              className="w-7 h-7 rounded-full border-2"
              style={{
                backgroundColor: courseColor || getCourseColor(courseId),
                borderColor: accentColor
              }}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Color Picker Modal */}
      <ColorPickerModal
        visible={colorPickerVisible}
        onClose={() => setColorPickerVisible(false)}
        currentColor={courseColor || getCourseColor(courseId)}
        onSelectColor={handleSelectColor}
        saving={savingColor}
        accentColor={accentColor}
      />

      {/* Tab Navigator */}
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
            title: "Home",
            tabBarIcon: ({ color }) => <TabBarIcon name="home-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="announcements"
          options={{
            title: "Announcements",
            tabBarIcon: ({ color }) => <TabBarIcon name="megaphone-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="assignments"
          options={{
            title: "Assignments",
            tabBarIcon: ({ color }) => <TabBarIcon name="document-text-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="discussions"
          options={{
            title: "Discussions",
            tabBarIcon: ({ color }) => <TabBarIcon name="chatbubbles-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="materials"
          options={{
            title: "Materials",
            tabBarIcon: ({ color }) => <TabBarIcon name="folder-outline" color={color} />,
          }}
        />
        <Tabs.Screen
          name="grades"
          options={{
            href: null, // Hide from tab bar but keep route accessible
          }}
        />
      </Tabs>
    </View>
  );
}

export default function CourseLayout() {
  const { id, name, color } = useLocalSearchParams<{
    id: string;
    name?: string;
    color?: string;
  }>();

  const courseId = String(id || "");
  const courseName = String(name || "Course");
  const courseColor = getValidColor(color);

  return (
    <CourseProvider courseId={courseId} courseName={courseName} courseColor={courseColor}>
      <CourseLayoutInner />
    </CourseProvider>
  );
}
