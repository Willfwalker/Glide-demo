import { View, Text, ScrollView, Modal, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DiscussionTopic } from "../../config/api";
import { stripHtml, stripHtmlForPreview, formatFullDate, parseContentWithLinks } from "../../utils";

interface DiscussionModalProps {
  discussion: DiscussionTopic | null;
  visible: boolean;
  onClose: () => void;
}

export function DiscussionModal({ discussion, visible, onClose }: DiscussionModalProps) {
  const insets = useSafeAreaInsets();

  if (!discussion) return null;

  const content = stripHtml(discussion.message || "");

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-primary-50 dark:bg-background-dark">
        {/* Header with drag indicator */}
        <View className="bg-primary-50 dark:bg-background-dark">
          <View className="items-center pt-3 pb-2">
            <View className="w-9 h-1 rounded-full bg-primary-300 dark:bg-primary-600" />
          </View>
          <View className="px-4 pb-3">
            <Text className="text-lg font-semibold text-primary-900 dark:text-white text-center">
              Discussion
            </Text>
          </View>
        </View>

        {/* Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}
        >
          {/* Title Card */}
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-3 shadow-sm">
            <View className="flex-row items-center mb-2">
              {discussion.pinned && (
                <View className="flex-row items-center mr-3">
                  <Ionicons name="pin" size={14} color="#FF9500" />
                  <Text className="text-xs text-orange-500 ml-1">Pinned</Text>
                </View>
              )}
              {discussion.locked && (
                <View className="flex-row items-center">
                  <Ionicons name="lock-closed" size={14} color="#8E8E93" />
                  <Text className="text-xs text-primary-500 dark:text-primary-400 ml-1">Locked</Text>
                </View>
              )}
            </View>
            <Text className="text-xl font-semibold text-primary-900 dark:text-white">
              {stripHtmlForPreview(discussion.title)}
            </Text>

            {/* Meta info */}
            <View className="mt-4 pt-3 border-t border-primary-100 dark:border-primary-600">
              {discussion.authorName && (
                <View className="flex-row items-center mb-1">
                  <Ionicons name="person-outline" size={14} color="#9CA3AF" />
                  <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                    {discussion.authorName}
                  </Text>
                </View>
              )}
              <View className="flex-row items-start">
                <Ionicons name="time-outline" size={14} color="#9CA3AF" style={{ marginTop: 2 }} />
                <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1 flex-1">
                  {formatFullDate(discussion.postedAt)}
                </Text>
              </View>
            </View>
          </View>

          {/* Message Content */}
          {content && (
            <View className="bg-white dark:bg-primary-700 rounded-xl p-4 shadow-sm">
              <Text className="text-base text-primary-800 dark:text-primary-200 leading-6">
                {parseContentWithLinks(content).map((segment, index) => {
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
            </View>
          )}

          {/* Open in Canvas button */}
          {discussion.htmlUrl && (
            <View className="mt-3 bg-white dark:bg-primary-700 rounded-xl p-4 shadow-sm">
              <Text
                className="text-blue-500 text-center font-medium"
                onPress={() => Linking.openURL(discussion.htmlUrl!)}
              >
                Open in Canvas to Reply
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
