import { View, Text, ScrollView, Modal, Linking, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Assignment } from "../../config/api";
import { stripHtml, formatFullDate, formatDueDate, parseContentWithLinks } from "../../utils";

interface AssignmentDetailModalProps {
  assignment: Assignment | null;
  visible: boolean;
  onClose: () => void;
}

export function AssignmentDetailModal({ assignment, visible, onClose }: AssignmentDetailModalProps) {
  const insets = useSafeAreaInsets();

  if (!assignment) return null;

  // Grade and submission status from backend
  const hasGrade = assignment.score !== null && assignment.score !== undefined;
  const isGraded = assignment.gradeInfo?.graded || assignment.submissionStatus === "graded";
  const isSubmitted = assignment.gradeInfo?.submitted || assignment.submissionStatus === "submitted" || isGraded;
  const isMissing = assignment.gradeInfo?.missing;
  const isLate = assignment.gradeInfo?.late;

  // Determine status display
  let statusText = "Not submitted";
  let statusColor = "#8E8E93"; // iOS gray
  let statusBgColor = "#8E8E9320";

  if (isMissing) {
    statusText = "Missing";
    statusColor = "#FF3B30"; // iOS red
    statusBgColor = "#FF3B3020";
  } else if (isGraded && hasGrade) {
    statusText = "Graded";
    statusColor = isLate ? "#FF9500" : "#34C759"; // iOS orange if late, green otherwise
    statusBgColor = isLate ? "#FF950020" : "#34C75920";
  } else if (isSubmitted) {
    statusText = "Submitted";
    statusColor = "#007AFF"; // iOS blue
    statusBgColor = "#007AFF20";
  }

  // Calculate percentage if graded
  let percentage: number | null = null;
  if (hasGrade && assignment.pointsPossible) {
    percentage = (assignment.score! / assignment.pointsPossible) * 100;
  }

  const description = stripHtml(assignment.description || "");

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
              Assignment
            </Text>
          </View>
        </View>

        {/* Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}
        >
          {/* Title and Status Card */}
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-3 shadow-sm">
            <Text className="text-xl font-semibold text-primary-900 dark:text-white mb-3">
              {assignment.name}
            </Text>

            {/* Status Badge */}
            <View className="flex-row mb-4">
              <View
                className="px-3 py-1.5 rounded-full"
                style={{ backgroundColor: statusBgColor }}
              >
                <Text style={{ color: statusColor }} className="text-sm font-medium">
                  {statusText}
                  {isLate && isGraded && " (Late)"}
                </Text>
              </View>
            </View>

            {/* Grade Display */}
            {hasGrade && (
              <View className="bg-primary-50 dark:bg-primary-600/50 rounded-lg p-4 mb-4">
                <Text className="text-sm text-primary-500 dark:text-primary-400 mb-1">
                  Your Grade
                </Text>
                <View className="flex-row items-end">
                  <Text
                    className="text-3xl font-bold"
                    style={{ color: statusColor }}
                  >
                    {assignment.score}
                  </Text>
                  <Text className="text-lg text-primary-500 dark:text-primary-400 mb-0.5">
                    /{assignment.pointsPossible || 0}
                  </Text>
                  {percentage !== null && (
                    <Text
                      className="text-lg font-medium ml-2 mb-0.5"
                      style={{ color: statusColor }}
                    >
                      ({Math.round(percentage)}%)
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* Meta info */}
            <View className="pt-3 border-t border-primary-100 dark:border-primary-600">
              {/* Due Date */}
              {assignment.dueAt && (
                <View className="flex-row items-center mb-2">
                  <Ionicons name="calendar-outline" size={16} color="#9CA3AF" />
                  <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
                    Due: {formatFullDate(assignment.dueAt)}
                  </Text>
                  {!isSubmitted && !isGraded && !isMissing && (
                    <Text className="text-sm text-primary-500 dark:text-primary-400 ml-1">
                      ({formatDueDate(assignment.dueAt)})
                    </Text>
                  )}
                </View>
              )}

              {/* Points */}
              <View className="flex-row items-center mb-2">
                <Ionicons name="ribbon-outline" size={16} color="#9CA3AF" />
                <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
                  {assignment.pointsPossible ? `${assignment.pointsPossible} points possible` : "No points"}
                </Text>
              </View>

              {/* Course */}
              {assignment.courseName && (
                <View className="flex-row items-center">
                  <Ionicons name="book-outline" size={16} color="#9CA3AF" />
                  <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
                    {assignment.courseName}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Description Card */}
          <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-3 shadow-sm">
            <Text className="text-base font-medium text-primary-900 dark:text-white mb-3">
              Description
            </Text>
            {description ? (
              <Text className="text-base text-primary-700 dark:text-primary-300 leading-6">
                {parseContentWithLinks(description).map((segment, index) => {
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

          {/* Open in Canvas Button */}
          {assignment.htmlUrl && (
            <TouchableOpacity
              onPress={() => Linking.openURL(assignment.htmlUrl!)}
              activeOpacity={0.8}
              className="bg-blue-500 rounded-xl p-4 items-center shadow-sm"
            >
              <View className="flex-row items-center">
                <Ionicons name="open-outline" size={20} color="white" />
                <Text className="text-white font-semibold text-base ml-2">
                  {isSubmitted || isGraded ? "View in Canvas" : "Submit in Canvas"}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
