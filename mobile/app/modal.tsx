import { StatusBar } from "expo-status-bar";
import { Platform, View, Text, TouchableOpacity, Alert } from "react-native";
import { router } from "expo-router";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useAuth } from "../contexts/AuthContext";

export default function ProfileModal() {
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-background-light dark:bg-background-dark p-4">
      <StatusBar style={Platform.OS === "ios" ? "light" : "auto"} />

      {/* Profile Header */}
      <View className="items-center py-8">
        <View className="w-20 h-20 rounded-full bg-primary-200 dark:bg-primary-600 items-center justify-center mb-4">
          <FontAwesome name="user" size={40} color="#64748B" />
        </View>
        <Text className="text-xl font-bold text-primary-800 dark:text-white">
          {user?.displayName || "Student"}
        </Text>
        <Text className="text-primary-500 dark:text-primary-300">
          {user?.phoneNumber || user?.email || ""}
        </Text>
      </View>

      {/* Settings Options */}
      <View className="bg-white dark:bg-primary-700 rounded-xl overflow-hidden mb-6">
        <TouchableOpacity className="flex-row items-center p-4 border-b border-primary-100 dark:border-primary-600">
          <FontAwesome name="link" size={20} color="#64748B" />
          <Text className="flex-1 ml-4 text-primary-800 dark:text-white">
            Connect Canvas
          </Text>
          <FontAwesome name="chevron-right" size={14} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity className="flex-row items-center p-4 border-b border-primary-100 dark:border-primary-600">
          <FontAwesome name="bell" size={20} color="#64748B" />
          <Text className="flex-1 ml-4 text-primary-800 dark:text-white">
            Notifications
          </Text>
          <FontAwesome name="chevron-right" size={14} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity className="flex-row items-center p-4">
          <FontAwesome name="cog" size={20} color="#64748B" />
          <Text className="flex-1 ml-4 text-primary-800 dark:text-white">
            Settings
          </Text>
          <FontAwesome name="chevron-right" size={14} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Sign Out Button */}
      <TouchableOpacity
        onPress={handleSignOut}
        className="bg-red-500 py-4 rounded-xl items-center"
      >
        <Text className="text-white font-semibold">Sign Out</Text>
      </TouchableOpacity>

      {/* App Version */}
      <Text className="text-center text-primary-400 dark:text-primary-500 mt-8 text-sm">
        Glide v1.0.0
      </Text>
    </View>
  );
}
