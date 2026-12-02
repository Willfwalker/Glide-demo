import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Assignment } from "../../config/api";
import { formatDueDate, getDueStatusColor } from "../../utils";

interface AssignmentItemProps {
  assignment: Assignment;
  onPress?: () => void;
  showCourseInfo?: boolean; // Set to false when inside a course view
}

export function AssignmentItem({ assignment, onPress, showCourseInfo = true }: AssignmentItemProps) {
  // Grade and submission status from backend
  const hasGrade = assignment.score !== null && assignment.score !== undefined;
  const isGraded = assignment.gradeInfo?.graded || assignment.submissionStatus === "graded";
  const isSubmitted = assignment.gradeInfo?.submitted || assignment.submissionStatus === "submitted" || isGraded;
  const isMissing = assignment.gradeInfo?.missing;
  const isLate = assignment.gradeInfo?.late;

  // Determine status display
  let statusText = "";
  let statusColor = "#8E8E93"; // iOS gray

  if (isMissing) {
    statusText = "Missing";
    statusColor = "#FF3B30"; // iOS red
  } else if (isGraded && hasGrade) {
    statusText = `${assignment.score}/${assignment.pointsPossible || 0}`;
    statusColor = isLate ? "#FF9500" : "#34C759"; // iOS orange if late, green otherwise
  } else if (isSubmitted) {
    statusText = "Submitted";
    statusColor = "#007AFF"; // iOS blue
  }
  // For unsubmitted items, don't show status on right - due date is shown in subtitle

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      className="flex-row items-center py-3 border-b border-primary-100/80 dark:border-primary-600/50"
    >
      {showCourseInfo && (
        <View
          className="w-1 h-10 rounded-full mr-3"
          style={{ backgroundColor: assignment.courseColor || "#007AFF" }}
        />
      )}
      <View className="flex-1 mr-2">
        <Text
          className="text-[16px] text-primary-900 dark:text-white"
          numberOfLines={1}
        >
          {assignment.name}
        </Text>
        <Text className="text-[13px] text-primary-500 dark:text-primary-400 mt-0.5" numberOfLines={1}>
          {showCourseInfo ? (
            assignment.courseName
          ) : (
            <>
              {assignment.pointsPossible ? `${assignment.pointsPossible} pts` : 'No points'}
              {assignment.dueAt && `  •  ${formatDueDate(assignment.dueAt)}`}
            </>
          )}
        </Text>
      </View>
      <View className="flex-row items-center">
        {statusText && (
          <Text style={{ color: statusColor }} className="text-[15px] font-medium mr-1">
            {statusText}
          </Text>
        )}
        {onPress && (
          <Ionicons name="chevron-forward" size={16} color="#C7C7CC" />
        )}
      </View>
    </TouchableOpacity>
  );
}

export function AssignmentItemSkeleton({ showCourseInfo = true }: { showCourseInfo?: boolean }) {
  return (
    <View className="flex-row items-center py-3 border-b border-primary-100/80 dark:border-primary-600/50">
      {showCourseInfo && (
        <View className="w-1 h-10 rounded-full mr-3 bg-primary-200 dark:bg-primary-600" />
      )}
      <View className="flex-1 mr-2">
        <View className="h-[18px] w-3/4 bg-primary-200 dark:bg-primary-600 rounded mb-1.5" />
        <View className="h-[14px] w-2/5 bg-primary-200 dark:bg-primary-600 rounded" />
      </View>
      <View className="flex-row items-center">
        <View className="h-[16px] w-12 bg-primary-200 dark:bg-primary-600 rounded mr-1" />
        <View className="h-4 w-4 bg-primary-200 dark:bg-primary-600 rounded" />
      </View>
    </View>
  );
}
