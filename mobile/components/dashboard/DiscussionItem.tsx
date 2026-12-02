import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DiscussionTopic } from "../../config/api";
import { stripHtmlForPreview, truncateText, formatPostedDate, formatDueDate } from "../../utils";

interface DiscussionItemProps {
  discussion: DiscussionTopic;
  onPress?: () => void;
  showCourseInfo?: boolean;
}

export function DiscussionItem({ discussion, onPress, showCourseInfo = true }: DiscussionItemProps) {
  const contentPreview = truncateText(discussion.message || "");
  const isGraded = !!discussion.assignmentId;

  // Grade and submission status (for graded discussions)
  const hasGrade = discussion.score !== null && discussion.score !== undefined;
  const isGradedStatus = discussion.gradeInfo?.graded || discussion.submissionStatus === "graded";
  const isSubmitted = discussion.gradeInfo?.submitted || discussion.submissionStatus === "submitted" || isGradedStatus;
  const isMissing = discussion.gradeInfo?.missing;
  const isLate = discussion.gradeInfo?.late;

  // Determine status display for graded discussions
  let statusText = "";
  let statusColor = "#8E8E93"; // iOS gray

  if (isGraded) {
    if (isMissing) {
      statusText = "Missing";
      statusColor = "#FF3B30"; // iOS red
    } else if (isGradedStatus && hasGrade) {
      statusText = `${discussion.score}/${discussion.pointsPossible || 0}`;
      statusColor = isLate ? "#FF9500" : "#34C759"; // iOS orange if late, green otherwise
    } else if (isSubmitted) {
      statusText = "Submitted";
      statusColor = "#007AFF"; // iOS blue
    }
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className="mb-3"
    >
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4 shadow-sm">
        <View className="flex-row">
          <View className="flex-1 mr-2">
            {/* Title with status indicators */}
            <View className="flex-row items-center">
              {discussion.pinned && (
                <Ionicons name="pin" size={14} color="#FF9500" style={{ marginRight: 6 }} />
              )}
              {discussion.locked && (
                <Ionicons name="lock-closed" size={14} color="#8E8E93" style={{ marginRight: 6 }} />
              )}
              <Text
                className="text-base font-medium text-primary-900 dark:text-white flex-1"
                numberOfLines={2}
              >
                {stripHtmlForPreview(discussion.title)}
              </Text>
            </View>

            {/* Subtitle: Course name or points/due date for graded discussions */}
            <Text className="text-[13px] text-primary-500 dark:text-primary-400 mt-1" numberOfLines={1}>
              {showCourseInfo && discussion.courseName ? (
                discussion.courseName
              ) : isGraded ? (
                <>
                  {discussion.pointsPossible ? `${discussion.pointsPossible} pts` : 'No points'}
                  {discussion.dueAt && `  •  ${formatDueDate(discussion.dueAt)}`}
                </>
              ) : (
                `Posted ${formatPostedDate(discussion.postedAt)}`
              )}
            </Text>

            {/* Content preview (only for non-graded or when showing course info) */}
            {contentPreview && !isGraded && (
              <Text
                className="text-sm text-primary-500 dark:text-primary-400 mt-1"
                numberOfLines={2}
              >
                {contentPreview}
              </Text>
            )}

            {/* Author info for non-graded discussions */}
            {!isGraded && discussion.authorName && (
              <Text className="text-xs text-primary-400 dark:text-primary-500 mt-2">
                by {discussion.authorName}
              </Text>
            )}
          </View>

          {/* Right side: Status for graded discussions or chevron */}
          <View className="flex-row items-center justify-end">
            {statusText && (
              <Text style={{ color: statusColor }} className="text-[15px] font-medium mr-1">
                {statusText}
              </Text>
            )}
            {onPress && (
              <Ionicons name="chevron-forward" size={16} color="#C7C7CC" />
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function DiscussionItemSkeleton() {
  return (
    <View className="mb-3">
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4">
        <View className="h-5 w-3/4 bg-primary-100 dark:bg-primary-600 rounded mb-2" />
        <View className="h-4 w-1/2 bg-primary-100 dark:bg-primary-600 rounded mb-2" />
        <View className="h-4 w-full bg-primary-100 dark:bg-primary-600 rounded mb-1" />
        <View className="flex-row justify-between mt-2">
          <View className="h-3 w-20 bg-primary-100 dark:bg-primary-600 rounded" />
          <View className="h-3 w-12 bg-primary-100 dark:bg-primary-600 rounded" />
        </View>
      </View>
    </View>
  );
}
