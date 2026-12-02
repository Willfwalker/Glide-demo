import React from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Linking,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useAssignmentContext } from "./_context";
import { formatFullDate } from "../../../../utils";
import { SubmissionAttachment } from "../../../../config/api";
import { darkenColor } from "../../../../components/dashboard";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(contentType: string): string {
  if (contentType.includes("pdf")) return "document-text";
  if (contentType.includes("image")) return "image";
  if (contentType.includes("video")) return "videocam";
  if (contentType.includes("audio")) return "musical-notes";
  if (contentType.includes("word") || contentType.includes("document")) return "document";
  if (contentType.includes("sheet") || contentType.includes("excel")) return "grid";
  if (contentType.includes("presentation") || contentType.includes("powerpoint")) return "easel";
  return "document-outline";
}

function AttachmentItem({ attachment }: { attachment: SubmissionAttachment }) {
  const handlePress = () => {
    if (attachment.url) {
      Linking.openURL(attachment.url);
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      className="flex-row items-center bg-primary-50 dark:bg-primary-600/50 rounded-xl p-3 mb-2"
    >
      <View className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 items-center justify-center mr-3">
        <Ionicons
          name={getFileIcon(attachment.contentType) as any}
          size={20}
          color="#007AFF"
        />
      </View>
      <View className="flex-1 mr-2">
        <Text
          className="text-sm font-medium text-primary-900 dark:text-white"
          numberOfLines={1}
        >
          {attachment.displayName || attachment.filename}
        </Text>
        <Text className="text-xs text-primary-500 dark:text-primary-400">
          {formatFileSize(attachment.size)}
        </Text>
      </View>
      <Ionicons name="download-outline" size={20} color="#007AFF" />
    </TouchableOpacity>
  );
}

export default function AssignmentSubmissionScreen() {
  const {
    assignment,
    submissionDetails,
    loading,
    submissionLoading,
    refreshAssignment,
    refreshSubmission,
    courseColor,
  } = useAssignmentContext();
  const [refreshing, setRefreshing] = React.useState(false);
  const accentColor = darkenColor(courseColor, 50);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshAssignment(), refreshSubmission()]);
    setRefreshing(false);
  };

  if (loading || submissionLoading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  if (!assignment) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center p-4">
        <Ionicons name="alert-circle-outline" size={48} color="#9CA3AF" />
        <Text className="text-primary-500 dark:text-primary-400 text-center mt-2">
          Assignment not found
        </Text>
      </View>
    );
  }

  // Determine submission status
  const hasGrade = assignment.score !== null && assignment.score !== undefined;
  const isGraded = assignment.gradeInfo?.graded || assignment.submissionStatus === "graded";
  const isSubmitted = assignment.gradeInfo?.submitted || assignment.submissionStatus === "submitted" || isGraded;
  const isMissing = assignment.gradeInfo?.missing;
  const isLate = assignment.gradeInfo?.late;

  // Calculate percentage
  let percentage: number | null = null;
  if (hasGrade && assignment.pointsPossible) {
    percentage = (assignment.score! / assignment.pointsPossible) * 100;
  }

  // Get submission content
  const hasSubmissionContent = submissionDetails && (
    submissionDetails.body ||
    submissionDetails.url ||
    (submissionDetails.attachments && submissionDetails.attachments.length > 0)
  );

  return (
    <ScrollView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Submission Status Card */}
      <View className="bg-white dark:bg-primary-700 rounded-xl p-5 mb-4 shadow-sm">
        {isGraded && hasGrade ? (
          // Graded state
          <>
            <View className="items-center mb-4">
              <View className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 items-center justify-center mb-3">
                <Ionicons name="checkmark-circle" size={40} color={isLate ? "#FF9500" : "#34C759"} />
              </View>
              <Text className="text-lg font-semibold text-primary-900 dark:text-white">
                Graded{isLate ? " (Late)" : ""}
              </Text>
            </View>

            {/* Grade Display */}
            <View className="bg-primary-50 dark:bg-primary-600/50 rounded-xl p-4 items-center">
              <Text className="text-sm text-primary-500 dark:text-primary-400 mb-1">
                Your Score
              </Text>
              <View className="flex-row items-end">
                <Text
                  className="text-4xl font-bold"
                  style={{ color: isLate ? "#FF9500" : "#34C759" }}
                >
                  {assignment.score}
                </Text>
                <Text className="text-xl text-primary-500 dark:text-primary-400 mb-1">
                  /{assignment.pointsPossible || 0}
                </Text>
              </View>
              {percentage !== null && (
                <Text
                  className="text-lg font-medium mt-1"
                  style={{ color: isLate ? "#FF9500" : "#34C759" }}
                >
                  {Math.round(percentage)}%
                </Text>
              )}
            </View>
          </>
        ) : isSubmitted ? (
          // Submitted but not graded
          <>
            <View className="items-center mb-4">
              <View className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 items-center justify-center mb-3">
                <Ionicons name="cloud-done" size={40} color="#007AFF" />
              </View>
              <Text className="text-lg font-semibold text-primary-900 dark:text-white">
                Submitted
              </Text>
              <Text className="text-sm text-primary-500 dark:text-primary-400 mt-1">
                Waiting for grade
              </Text>
            </View>

            <View className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
              <View className="flex-row items-center">
                <Ionicons name="time-outline" size={18} color="#007AFF" />
                <Text className="text-sm text-blue-700 dark:text-blue-300 ml-2">
                  Your submission is being reviewed by your instructor.
                </Text>
              </View>
            </View>
          </>
        ) : isMissing ? (
          // Missing state
          <>
            <View className="items-center mb-4">
              <View className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 items-center justify-center mb-3">
                <Ionicons name="alert-circle" size={40} color="#FF3B30" />
              </View>
              <Text className="text-lg font-semibold text-primary-900 dark:text-white">
                Missing
              </Text>
              <Text className="text-sm text-red-500 mt-1">
                This assignment was not submitted
              </Text>
            </View>

            <View className="bg-red-50 dark:bg-red-900/20 rounded-xl p-4">
              <View className="flex-row items-start">
                <Ionicons name="warning-outline" size={18} color="#FF3B30" style={{ marginTop: 1 }} />
                <Text className="text-sm text-red-700 dark:text-red-300 ml-2 flex-1">
                  The due date has passed. Contact your instructor if you need to submit late.
                </Text>
              </View>
            </View>
          </>
        ) : (
          // Not submitted yet
          <>
            <View className="items-center mb-4">
              <View className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-600 items-center justify-center mb-3">
                <Ionicons name="document-outline" size={40} color="#9CA3AF" />
              </View>
              <Text className="text-lg font-semibold text-primary-900 dark:text-white">
                Not Submitted
              </Text>
              {assignment.dueAt && (
                <Text className="text-sm text-primary-500 dark:text-primary-400 mt-1">
                  Due: {formatFullDate(assignment.dueAt)}
                </Text>
              )}
            </View>

            <View className="bg-primary-50 dark:bg-primary-600/50 rounded-xl p-4">
              <View className="flex-row items-start">
                <Ionicons name="information-circle-outline" size={18} color="#6B7280" style={{ marginTop: 1 }} />
                <Text className="text-sm text-primary-600 dark:text-primary-300 ml-2 flex-1">
                  Submit your work through Canvas to complete this assignment.
                </Text>
              </View>
            </View>
          </>
        )}
      </View>

      {/* Submission Content - Only show if submitted */}
      {isSubmitted && hasSubmissionContent && (
        <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-4 shadow-sm">
          <Text className="text-base font-medium text-primary-900 dark:text-white mb-3">
            Your Submission
          </Text>

          {/* Submission Info */}
          {submissionDetails?.submittedAt && (
            <View className="flex-row items-center mb-3">
              <Ionicons name="time-outline" size={16} color="#9CA3AF" />
              <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
                Submitted {formatFullDate(submissionDetails.submittedAt)}
                {submissionDetails.attempt > 1 && ` (Attempt ${submissionDetails.attempt})`}
              </Text>
            </View>
          )}

          {/* Text Entry */}
          {submissionDetails?.body && (
            <View className="bg-primary-50 dark:bg-primary-600/50 rounded-xl p-4 mb-3">
              <Text className="text-sm text-primary-700 dark:text-primary-300">
                {submissionDetails.body.replace(/<[^>]*>/g, '')}
              </Text>
            </View>
          )}

          {/* URL Submission */}
          {submissionDetails?.url && (
            <TouchableOpacity
              onPress={() => Linking.openURL(submissionDetails.url!)}
              className="flex-row items-center bg-primary-50 dark:bg-primary-600/50 rounded-xl p-4 mb-3"
            >
              <Ionicons name="link-outline" size={20} color="#007AFF" />
              <Text className="text-sm text-blue-500 ml-2 flex-1" numberOfLines={2}>
                {submissionDetails.url}
              </Text>
              <Ionicons name="open-outline" size={16} color="#007AFF" />
            </TouchableOpacity>
          )}

          {/* File Attachments */}
          {submissionDetails?.attachments && submissionDetails.attachments.length > 0 && (
            <View>
              <Text className="text-sm font-medium text-primary-600 dark:text-primary-400 mb-2">
                Attached Files
              </Text>
              {submissionDetails.attachments.map((attachment) => (
                <AttachmentItem key={attachment.id} attachment={attachment} />
              ))}
            </View>
          )}
        </View>
      )}

      {/* Points Info */}
      <View className="bg-white dark:bg-primary-700 rounded-xl p-4 mb-4 shadow-sm">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Ionicons name="ribbon-outline" size={20} color="#9CA3AF" />
            <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
              Points Possible
            </Text>
          </View>
          <Text className="text-base font-medium text-primary-900 dark:text-white">
            {assignment.pointsPossible || 0}
          </Text>
        </View>
      </View>

      {/* Submit Button - Only show for unsubmitted assignments */}
      {!isSubmitted && !isGraded && assignment.htmlUrl && (
        <TouchableOpacity
          onPress={() => Linking.openURL(assignment.htmlUrl!)}
          activeOpacity={0.8}
          className="rounded-xl p-4 items-center shadow-sm bg-blue-500"
        >
          <View className="flex-row items-center">
            <Ionicons name="cloud-upload-outline" size={20} color="white" />
            <Text className="font-semibold text-base ml-2 text-white">
              Submit in Canvas
            </Text>
          </View>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}
