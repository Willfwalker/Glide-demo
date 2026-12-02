import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useAssignmentContext } from "./_context";
import { formatFullDate } from "../../../../utils";
import { useAuth } from "../../../../contexts/AuthContext";
import { darkenColor } from "../../../../components/dashboard";

export default function AssignmentFeedbackScreen() {
  const { submissionDetails, submissionLoading, refreshSubmission, addComment, courseColor } = useAssignmentContext();
  const { profile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [sending, setSending] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const accentColor = darkenColor(courseColor, 50);

  // Get the student's user ID from submission details
  const studentUserId = submissionDetails?.userId;
  // Also check by name if available
  const studentName = profile?.displayName;

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshSubmission();
    setRefreshing(false);
  };

  const handleSendComment = async () => {
    if (!newComment.trim() || sending) return;

    setSending(true);
    const result = await addComment(newComment.trim());
    if (result) {
      setNewComment("");
      // Scroll to bottom after adding comment
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
    setSending(false);
  };

  // Scroll to bottom when comments load
  useEffect(() => {
    if (submissionDetails?.comments?.length) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: false });
      }, 100);
    }
  }, [submissionDetails?.comments?.length]);

  if (submissionLoading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  const comments = submissionDetails?.comments || [];
  const hasComments = comments.length > 0;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-primary-50 dark:bg-background-dark"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 180 : 0}
    >
      <ScrollView
        ref={scrollViewRef}
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {hasComments ? (
          <View className="gap-4">
            {comments.map((comment) => {
              // Determine if this is the student's own comment
              // Check by authorId matching submission userId, or by name matching profile name
              const isStudent =
                (studentUserId && comment.authorId === studentUserId) ||
                (studentName && comment.authorName.toLowerCase().includes(studentName.toLowerCase().split(' ')[0]));

              return (
                <View
                  key={comment.id}
                  className={`max-w-[80%] ${isStudent ? "self-end" : "self-start"}`}
                >
                  {/* Author name for instructor comments */}
                  {!isStudent && (
                    <Text className="text-xs text-primary-500 dark:text-primary-400 mb-1 ml-3">
                      {comment.authorName}
                    </Text>
                  )}

                  {/* Comment bubble */}
                  <View
                    className={`rounded-2xl px-4 py-3 ${
                      isStudent
                        ? "bg-blue-500 rounded-br-md"
                        : "bg-white dark:bg-primary-700 rounded-bl-md"
                    }`}
                    style={{
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.05,
                      shadowRadius: 2,
                      elevation: 1,
                    }}
                  >
                    <Text
                      className={`text-[15px] leading-6 ${
                        isStudent
                          ? "text-white"
                          : "text-primary-800 dark:text-white"
                      }`}
                    >
                      {comment.comment}
                    </Text>
                  </View>

                  {/* Timestamp */}
                  <Text
                    className={`text-[11px] text-primary-400 dark:text-primary-500 mt-1 ${
                      isStudent ? "mr-3 text-right" : "ml-3"
                    }`}
                  >
                    {formatFullDate(comment.createdAt)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View className="flex-1 items-center justify-center py-12">
            <View className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-600 items-center justify-center mb-4">
              <Ionicons name="chatbubbles-outline" size={32} color="#9CA3AF" />
            </View>
            <Text className="text-lg font-medium text-primary-700 dark:text-primary-300 text-center">
              No Feedback Yet
            </Text>
            <Text className="text-sm text-primary-500 dark:text-primary-400 text-center mt-1 px-8">
              Instructor comments and feedback will appear here once your submission is reviewed.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Comment Input - iMessage style */}
      <View className="bg-white dark:bg-primary-800 border-t border-primary-100 dark:border-primary-700 px-4 py-2 pb-4">
        <View className="flex-row items-center">
          <View className="flex-1 bg-primary-100 dark:bg-primary-700 rounded-3xl px-4 py-2 mr-3" style={{ minHeight: 40 }}>
            <TextInput
              className="text-[16px] text-primary-900 dark:text-white"
              placeholder="Message..."
              placeholderTextColor="#9CA3AF"
              value={newComment}
              onChangeText={setNewComment}
              multiline
              maxLength={1000}
              style={{ maxHeight: 100, paddingTop: 2, paddingBottom: 2 }}
            />
          </View>
          <TouchableOpacity
            onPress={handleSendComment}
            disabled={!newComment.trim() || sending}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: newComment.trim() && !sending ? "#007AFF" : "#E5E5EA",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {sending ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Ionicons
                name="arrow-up"
                size={22}
                color={newComment.trim() ? "white" : "#8E8E93"}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
