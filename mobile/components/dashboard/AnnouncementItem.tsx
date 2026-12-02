import { View, Text, TouchableOpacity } from "react-native";
import { Announcement } from "../../config/api";
import { stripHtmlForPreview, truncateText, formatPostedDate } from "../../utils";

interface AnnouncementItemProps {
  announcement: Announcement;
  onPress?: () => void;
}

export function AnnouncementItem({ announcement, onPress }: AnnouncementItemProps) {
  const contentPreview = truncateText(announcement.message || "");

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className="mb-3"
    >
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4 shadow-sm">
        <View>
          {/* Title */}
          <Text
            className="text-base font-medium text-primary-900 dark:text-white"
            numberOfLines={2}
          >
            {stripHtmlForPreview(announcement.title)}
          </Text>

          {/* Course name */}
          {announcement.courseName && (
            <Text
              className="text-sm text-primary-500 dark:text-primary-400 mt-1"
              numberOfLines={1}
            >
              {announcement.courseName}
            </Text>
          )}

          {/* Content preview */}
          {contentPreview && (
            <Text
              className="text-sm text-primary-500 dark:text-primary-400 mt-1 mb-2"
              numberOfLines={2}
            >
              {contentPreview}
            </Text>
          )}

          {/* Bottom row - Author and date */}
          <View className="flex-row justify-between items-center">
            {announcement.authorName ? (
              <Text className="text-xs text-primary-400 dark:text-primary-500">
                by {announcement.authorName}
              </Text>
            ) : (
              <View />
            )}
            <Text className="text-xs text-primary-400 dark:text-primary-500 font-medium">
              {formatPostedDate(announcement.postedAt)}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function AnnouncementItemSkeleton() {
  return (
    <View className="mb-3">
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
        <View className="h-5 w-3/4 bg-primary-100 dark:bg-primary-600 rounded mb-2" />
        <View className="h-4 w-1/2 bg-primary-100 dark:bg-primary-600 rounded mb-2" />
        <View className="h-4 w-full bg-primary-100 dark:bg-primary-600 rounded mb-1" />
        <View className="h-4 w-2/3 bg-primary-100 dark:bg-primary-600 rounded mb-3" />
        <View className="flex-row justify-between">
          <View className="h-3 w-20 bg-primary-100 dark:bg-primary-600 rounded" />
          <View className="h-3 w-12 bg-primary-100 dark:bg-primary-600 rounded" />
        </View>
      </View>
    </View>
  );
}
