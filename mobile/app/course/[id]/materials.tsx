import React from "react";
import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useCourseContext } from "./_context";
import { darkenColor } from "../../../components/dashboard";

// TODO: Implement materials/files functionality
// The Canvas API returns 403 when trying to access folder contents directly via /api/v1/folders/{folderId}/files
// Need to investigate alternative approaches:
// 1. Filter files by folder_id from the full course files list
// 2. Check if folder_id is being stored correctly in Firestore
// 3. Verify the folder IDs match between what's displayed and what's stored

export default function CourseMaterialsScreen() {
  const { courseColor } = useCourseContext();
  const accentColor = darkenColor(courseColor, 60);

  return (
    <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center p-6">
      <View className="bg-white dark:bg-primary-700 rounded-2xl p-8 items-center shadow-sm">
        <View
          className="w-16 h-16 rounded-full items-center justify-center mb-4"
          style={{ backgroundColor: `${accentColor}20` }}
        >
          <Ionicons name="folder-outline" size={32} color={accentColor} />
        </View>
        <Text className="text-xl font-semibold text-primary-900 dark:text-white mb-2">
          {"Coming Soon"}
        </Text>
        <Text className="text-primary-500 dark:text-primary-400 text-center">
          {"Course materials and files will be available in a future update."}
        </Text>
      </View>
    </View>
  );
}
