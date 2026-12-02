import React, { useState, useRef } from "react";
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
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useDiscussionContext } from "./_context";
import { DiscussionEntry } from "../../../../config/api";
import { stripHtml, formatPostedDate, extractImagesFromHtml } from "../../../../utils";
import { darkenColor } from "../../../../components/dashboard";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

function EntryCard({
  entry,
  onReply,
  onImagePress,
  depth = 0,
}: {
  entry: DiscussionEntry;
  onReply: (entryId: string) => void;
  onImagePress: (url: string) => void;
  depth?: number;
}) {
  const maxDepth = 2;
  const isNested = depth > 0;

  // Extract embedded images from HTML message
  const embeddedImages = extractImagesFromHtml(entry.message);

  return (
    <View
      className={`bg-white dark:bg-primary-700 rounded-xl p-4 mb-3 shadow-sm ${isNested ? "ml-4" : ""}`}
      style={isNested ? { borderLeftWidth: 3, borderLeftColor: "#4169E1" } : undefined}
    >
      {/* Author and timestamp */}
      <View className="flex-row items-center mb-2">
        <View className="w-8 h-8 rounded-full bg-primary-200 dark:bg-primary-600 items-center justify-center mr-2">
          <Text className="text-sm font-medium text-primary-700 dark:text-primary-300">
            {entry.userName?.charAt(0)?.toUpperCase() || "?"}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-sm font-medium text-primary-900 dark:text-white">
            {entry.userName || "Unknown"}
          </Text>
          <Text className="text-xs text-primary-400 dark:text-primary-500">
            {formatPostedDate(entry.createdAt)}
          </Text>
        </View>
      </View>

      {/* Message content */}
      <Text className="text-base text-primary-700 dark:text-primary-300 leading-6 mb-3">
        {stripHtml(entry.message)}
      </Text>

      {/* Embedded images from HTML content */}
      {embeddedImages.length > 0 && (
        <View className="mb-3">
          {embeddedImages.map((img, index) => (
            <TouchableOpacity
              key={`embedded-${index}`}
              onPress={() => onImagePress(img.url)}
              activeOpacity={0.9}
              className="mb-2"
            >
              <Image
                source={{ uri: img.url }}
                className="w-full rounded-lg"
                style={{ aspectRatio: 16 / 9 }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Attachments (images and files) */}
      {entry.attachments && entry.attachments.length > 0 && (
        <View className="mb-3">
          {entry.attachments.map((attachment) => {
            const isImage = attachment.contentType?.startsWith("image/") ||
              /\.(jpg|jpeg|png|gif|webp)$/i.test(attachment.filename || "");

            if (isImage && attachment.url) {
              return (
                <TouchableOpacity
                  key={attachment.id}
                  onPress={() => attachment.url && onImagePress(attachment.url)}
                  activeOpacity={0.9}
                  className="mb-2"
                >
                  <Image
                    source={{ uri: attachment.url }}
                    className="w-full rounded-lg"
                    style={{ aspectRatio: 16 / 9 }}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              );
            }

            // Non-image attachment (file)
            return (
              <TouchableOpacity
                key={attachment.id}
                onPress={() => attachment.url && Linking.openURL(attachment.url)}
                className="flex-row items-center bg-primary-50 dark:bg-primary-600 rounded-lg p-3 mb-2"
              >
                <Ionicons name="document-outline" size={20} color="#007AFF" />
                <Text className="text-sm text-blue-500 ml-2 flex-1" numberOfLines={1}>
                  {attachment.displayName || attachment.filename}
                </Text>
                <Ionicons name="download-outline" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Actions */}
      <View className="flex-row items-center">
        <TouchableOpacity
          onPress={() => onReply(entry.id)}
          className="flex-row items-center mr-4"
        >
          <Ionicons name="arrow-undo-outline" size={16} color="#007AFF" />
          <Text className="text-sm text-blue-500 ml-1">Reply</Text>
        </TouchableOpacity>

        {entry.ratingSum > 0 && (
          <View className="flex-row items-center">
            <Ionicons name="thumbs-up-outline" size={14} color="#9CA3AF" />
            <Text className="text-xs text-primary-400 dark:text-primary-500 ml-1">
              {entry.ratingSum}
            </Text>
          </View>
        )}
      </View>

      {/* Nested replies */}
      {entry.replies && entry.replies.length > 0 && depth < maxDepth && (
        <View className="mt-3">
          {entry.replies.map((reply) => (
            <EntryCard
              key={reply.id}
              entry={reply}
              onReply={onReply}
              onImagePress={onImagePress}
              depth={depth + 1}
            />
          ))}
        </View>
      )}

      {/* Show "X more replies" if nested too deep */}
      {entry.replies && entry.replies.length > 0 && depth >= maxDepth && (
        <Text className="text-sm text-blue-500 mt-2">
          {entry.replies.length} more {entry.replies.length === 1 ? "reply" : "replies"}...
        </Text>
      )}
    </View>
  );
}

export default function DiscussionEntriesScreen() {
  const {
    discussion,
    discussionView,
    entriesLoading,
    refreshEntries,
    postEntry,
    postReply,
    courseColor,
  } = useDiscussionContext();

  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);
  const accentColor = darkenColor(courseColor, 50);

  const handleImagePress = (url: string) => {
    setSelectedImage(url);
  };

  const closeImageViewer = () => {
    setSelectedImage(null);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshEntries();
    setRefreshing(false);
  };

  const handleReply = (entryId: string) => {
    setReplyingTo(entryId);
    inputRef.current?.focus();
  };

  const cancelReply = () => {
    setReplyingTo(null);
    setMessage("");
  };

  const handleSend = async () => {
    if (!message.trim() || sending) return;

    setSending(true);
    try {
      let result;
      if (replyingTo) {
        result = await postReply(replyingTo, message);
      } else {
        result = await postEntry(message);
      }

      if (result) {
        setMessage("");
        setReplyingTo(null);
      } else {
        Alert.alert("Error", "Failed to post your message. Please try again.");
      }
    } finally {
      setSending(false);
    }
  };

  const requiresInitialPost = discussionView?.requireInitialPost;

  if (entriesLoading) {
    return (
      <View className="flex-1 bg-primary-50 dark:bg-background-dark items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 120 : 0}
    >
      <ScrollView
        className="flex-1 bg-primary-50 dark:bg-background-dark"
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Initial Post Requirement Warning */}
        {requiresInitialPost && (
          <View className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 mb-4 border border-amber-200 dark:border-amber-700">
            <View className="flex-row items-center mb-2">
              <Ionicons name="information-circle" size={20} color="#F59E0B" />
              <Text className="text-sm font-medium text-amber-700 dark:text-amber-400 ml-2">
                Initial Post Required
              </Text>
            </View>
            <Text className="text-sm text-amber-600 dark:text-amber-500">
              You must post a reply before you can see other responses.
            </Text>
          </View>
        )}

        {/* Discussion Entries */}
        {discussionView?.entries && discussionView.entries.length > 0 ? (
          discussionView.entries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              onReply={handleReply}
              onImagePress={handleImagePress}
            />
          ))
        ) : (
          <View className="bg-white dark:bg-primary-700 rounded-xl p-6 items-center">
            <Ionicons name="chatbubbles-outline" size={48} color="#9CA3AF" />
            <Text className="text-primary-500 dark:text-primary-400 text-center mt-2">
              {requiresInitialPost
                ? "Post a reply to start the discussion"
                : "No posts yet. Be the first to contribute!"}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Compose Input */}
      {!discussion?.locked && (
        <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-primary-700 border-t border-primary-100 dark:border-primary-600 px-4 py-3">
          {/* Reply indicator */}
          {replyingTo && (
            <View className="flex-row items-center mb-2">
              <Text className="text-xs text-primary-500 dark:text-primary-400 flex-1">
                Replying to a post
              </Text>
              <TouchableOpacity onPress={cancelReply}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          )}

          <View className="flex-row items-end">
            <TextInput
              ref={inputRef}
              className="flex-1 bg-primary-50 dark:bg-primary-600 rounded-xl px-4 py-3 text-base text-primary-900 dark:text-white mr-2"
              placeholder={replyingTo ? "Write a reply..." : "Write a post..."}
              placeholderTextColor="#9CA3AF"
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={5000}
              editable={!sending}
              style={{ maxHeight: 100 }}
            />
            <TouchableOpacity
              onPress={handleSend}
              disabled={!message.trim() || sending}
              className="w-10 h-10 rounded-full bg-blue-500 items-center justify-center"
              style={{ opacity: !message.trim() || sending ? 0.5 : 1 }}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Locked indicator */}
      {discussion?.locked && (
        <View className="absolute bottom-0 left-0 right-0 bg-primary-100 dark:bg-primary-800 px-4 py-4 items-center">
          <View className="flex-row items-center">
            <Ionicons name="lock-closed" size={16} color="#9CA3AF" />
            <Text className="text-sm text-primary-500 dark:text-primary-400 ml-2">
              This discussion is locked
            </Text>
          </View>
        </View>
      )}

      {/* Full-screen Image Viewer Modal */}
      <Modal
        visible={!!selectedImage}
        transparent
        animationType="fade"
        onRequestClose={closeImageViewer}
      >
        <Pressable
          className="flex-1 bg-black"
          onPress={closeImageViewer}
        >
          {/* Close button */}
          <TouchableOpacity
            onPress={closeImageViewer}
            className="absolute top-12 right-4 z-10 w-10 h-10 rounded-full bg-black/50 items-center justify-center"
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Image */}
          <View className="flex-1 items-center justify-center">
            {selectedImage && (
              <Image
                source={{ uri: selectedImage }}
                style={{
                  width: SCREEN_WIDTH,
                  height: SCREEN_HEIGHT * 0.8,
                }}
                resizeMode="contain"
              />
            )}
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}
